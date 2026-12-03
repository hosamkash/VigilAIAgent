import { create } from "zustand";
import {
  buildIndexedFiles,
  listWorkspaceFiles,
  rankIndexedFiles,
  type IndexedFile,
} from "../lib/workspace-index";
import { rankSymbols, type CodeSymbol } from "../lib/symbol-extract";
import {
  ensureLocalCodeIndex,
  getLocalCodeIndexStatus,
  updateLocalCodeIndexFile,
  type CodeIndexSummary,
} from "../lib/cline-engine";
import { useAgentSettingsStore } from "./agentSettingsStore";

interface WorkspaceIndexState {
  root: string | null;
  files: IndexedFile[];
  symbols: CodeSymbol[];
  indexing: boolean;
  semanticIndexing: boolean;
  semantic: CodeIndexSummary | null;
  error: string | null;
  lastIndexedAt: number | null;
  rebuild: (root: string | null) => Promise<void>;
  rebuildDeep: () => Promise<void>;
  clear: () => void;
  queryFiles: (query: string, limit?: number) => IndexedFile[];
  querySymbols: (query: string, limit?: number) => CodeSymbol[];
  symbolsForPath: (path: string) => CodeSymbol[];
  touchSemanticFile: (absPath: string, content: string) => Promise<void>;
  refreshSemanticStatus: () => Promise<void>;
}

export const useWorkspaceIndexStore = create<WorkspaceIndexState>((set, get) => ({
  root: null,
  files: [],
  symbols: [],
  indexing: false,
  semanticIndexing: false,
  semantic: null,
  error: null,
  lastIndexedAt: null,
  clear: () =>
    set({
      root: null,
      files: [],
      symbols: [],
      indexing: false,
      semanticIndexing: false,
      semantic: null,
      error: null,
      lastIndexedAt: null,
    }),
  rebuild: async (root) => {
    const trimmed = (root || "").trim();
    if (!trimmed) {
      get().clear();
      return;
    }
    set({ indexing: true, error: null, root: trimmed });
    try {
      const paths = await listWorkspaceFiles(trimmed, 8_000);
      const files = buildIndexedFiles(paths, trimmed);
      set({
        files,
        symbols: [],
        indexing: false,
        lastIndexedAt: Date.now(),
        error: null,
      });
    } catch (err) {
      set({
        indexing: false,
        error: err instanceof Error ? err.message : String(err),
      });
    }

  },
  rebuildDeep: async () => {
    const trimmed = get().root;
    if (!trimmed || get().semanticIndexing) return;
    set({ semanticIndexing: true });
    try {
      const maxFiles = useAgentSettingsStore.getState().indexMaxFiles;
      const semantic = await ensureLocalCodeIndex(false, { maxFiles });
      if (get().root !== trimmed) return;
      set({ semantic, semanticIndexing: false });
    } catch (err) {
      if (get().root !== trimmed) return;
      set({
        semanticIndexing: false,
        error:
          get().error ||
          (err instanceof Error ? err.message : String(err)),
      });
    }
  },
  queryFiles: (query, limit = 12) =>
    rankIndexedFiles(get().files, query, limit),
  querySymbols: (query, limit = 12) =>
    rankSymbols(get().symbols, query, limit),
  symbolsForPath: (path) => {
    const norm = path.replace(/\\/g, "/");
    return get().symbols.filter((s) => s.path.replace(/\\/g, "/") === norm);
  },
  refreshSemanticStatus: async () => {
    try {
      const semantic = await getLocalCodeIndexStatus();
      set({ semantic });
    } catch {
      /* best-effort */
    }
  },
  touchSemanticFile: async (absPath, content) => {
    const root = get().root;
    if (!root) return;
    const normRoot = root.replace(/\\/g, "/").replace(/\/+$/, "");
    const normPath = absPath.replace(/\\/g, "/");
    if (normPath !== normRoot && !normPath.startsWith(`${normRoot}/`)) return;
    const rel = normPath.slice(normRoot.length).replace(/^\//, "");
    if (!rel) return;
    try {
      await updateLocalCodeIndexFile(rel, content);
      await get().refreshSemanticStatus();
    } catch {
      /* best-effort */
    }
  },
}));
