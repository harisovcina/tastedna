import { useState, useCallback, useEffect, useRef } from 'react';
import { Save, FileDown, Lock, Pencil, Check, Zap, CheckCircle2, Trash2, Loader2 } from 'lucide-react';
import { useBlueprintStore } from '../../store/blueprintStore';
import { useAuthStore } from '../../store/authStore';
import { toast } from '../../store/toastStore';
import { groupColor } from '../../utils/colors';
import { getFoodGroup } from '../../utils/foodGroups';
import type { Ingredient } from '../../types/flavor';

interface ConnectionSummary {
  harmony: number;
  contrast: number;
  bridge: number;
  classic: number;
  total: number;
}

interface Props {
  ingredients: Ingredient[];
  connectionSummary: ConnectionSummary;
  overallHarmony: number;
}

/**
 * Blueprint tab in Flavor Lab — save and export compositions.
 * Pro-gated: free users see the preview but can't save or export.
 * Persists to localStorage via blueprintStore.
 */
export function FlavorLabBlueprint({ ingredients, connectionSummary, overallHarmony }: Props) {
  const isLoggedIn = useAuthStore((s) => !!s.user);
  const saveBlueprint = useBlueprintStore((s) => s.saveBlueprint);
  const blueprints = useBlueprintStore((s) => s.blueprints);
  const deleteBlueprint = useBlueprintStore((s) => s.deleteBlueprint);

  const [name, setName] = useState('');
  const [isEditingName, setIsEditingName] = useState(false);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [justSaved, setJustSaved] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [showSavedList, setShowSavedList] = useState(false);
  const savingRef = useRef(false);
  const savedIdRef = useRef<string | null>(null);

  const defaultName = ingredients.length >= 2
    ? `${ingredients[0].name} + ${ingredients[1].name}${ingredients.length > 2 ? ` + ${ingredients.length - 2} more` : ''}`
    : 'Untitled Blueprint';

  const displayName = name || defaultName;

  // Look for an existing blueprint with the same (case-insensitive) title so
  // subsequent saves route to PATCH rather than creating a duplicate — this
  // runs on every change to name/ingredients/blueprints list, so a refresh or
  // a late fetch still resolves the association.
  const ingredientKey = ingredients.map((i) => i.id).join(',');
  const prevKeyRef = useRef<string>('');
  useEffect(() => {
    const key = `${displayName}|${ingredientKey}`;
    const match = blueprints.find((bp) => bp.title.toLowerCase() === displayName.toLowerCase());
    const matchId = match?.id ?? null;
    if (savedIdRef.current !== matchId) {
      savedIdRef.current = matchId;
      setSavedId(matchId);
    }
    if (prevKeyRef.current && prevKeyRef.current !== key) {
      setJustSaved(false);
    }
    prevKeyRef.current = key;
  }, [displayName, ingredientKey, blueprints]);

  const handleSave = useCallback(async () => {
    if (savingRef.current) return;
    savingRef.current = true;
    setIsSaving(true);
    const wasUpdate = !!savedIdRef.current;
    try {
      const bp = await saveBlueprint({
        id: savedIdRef.current ?? undefined,
        name: displayName,
        ingredientIds: ingredients.map((i) => i.id),
        metadata: { overallHarmony, connectionSummary },
      });
      savedIdRef.current = bp.id;
      setSavedId(bp.id);
      setJustSaved(true);
      toast.success(wasUpdate ? 'Blueprint updated' : 'Blueprint saved');
      setTimeout(() => setJustSaved(false), 3000);
    } finally {
      savingRef.current = false;
      setIsSaving(false);
    }
  }, [displayName, ingredients, overallHarmony, connectionSummary, saveBlueprint]);

  if (ingredients.length < 2) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center px-4 py-8 text-center">
        <div className="w-10 h-10 rounded-xl bg-[var(--hover-bg)] border border-[var(--border-light)] flex items-center justify-center mb-3">
          <Save size={18} className="text-[var(--fg-dim)]" />
        </div>
        <p className="text-[12px] font-semibold text-[var(--fg-muted)] mb-1">Flavor Blueprint</p>
        <p className="text-[11px] text-[var(--fg-dim)] max-w-[200px] leading-relaxed">
          Add 2+ ingredients to create a saveable Flavor Blueprint with compound analysis and PDF export.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 hide-scrollbar">

        {/* Blueprint name */}
        <div>
          <div className="text-[11px] font-mono uppercase tracking-[0.1em] text-[var(--fg-dim)] mb-2">
            Blueprint Name
          </div>
          <div className="flex items-center gap-2">
            {isEditingName ? (
              <div className="flex-1 flex items-center gap-1.5">
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={defaultName}
                  autoFocus
                  onKeyDown={(e) => { if (e.key === 'Enter') setIsEditingName(false); }}
                  className="flex-1 bg-white border border-[var(--fg-muted)] rounded-lg px-2.5 py-1.5 text-[12px] text-[var(--fg)] placeholder-[var(--fg-dim)] outline-none"
                />
                <button
                  onClick={() => setIsEditingName(false)}
                  className="w-6 h-6 rounded-md bg-[var(--fg)] text-white flex items-center justify-center"
                >
                  <Check size={11} />
                </button>
              </div>
            ) : (
              <button
                onClick={() => setIsEditingName(true)}
                className="flex-1 flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-[var(--border-light)] hover:border-[var(--border)] transition-colors text-left group"
              >
                <span className="flex-1 text-[12px] font-semibold text-[var(--fg)] truncate">
                  {displayName}
                </span>
                <Pencil size={10} className="text-[var(--fg-dim)] opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
              </button>
            )}
          </div>
        </div>

        {/* Ingredient list */}
        <div>
          <div className="text-[11px] font-mono uppercase tracking-[0.1em] text-[var(--fg-dim)] mb-2">
            Ingredients ({ingredients.length})
          </div>
          <div className="flex flex-wrap gap-1.5">
            {ingredients.map((ing) => {
              const color = groupColor(getFoodGroup(ing.category).groupId);
              return (
                <span
                  key={ing.id}
                  className="inline-flex items-center gap-1.5 pl-1 pr-2 py-0.5 rounded-full text-[11px] font-medium border"
                  style={{ backgroundColor: `${color}10`, borderColor: `${color}25`, color }}
                >
                  <span
                    className="w-3.5 h-3.5 rounded-full flex items-center justify-center text-[11px] font-bold text-white"
                    style={{ backgroundColor: color }}
                  >
                    {ing.name[0]?.toUpperCase()}
                  </span>
                  {ing.name}
                </span>
              );
            })}
          </div>
        </div>

        {/* Connection summary */}
        <div>
          <div className="text-[11px] font-mono uppercase tracking-[0.1em] text-[var(--fg-dim)] mb-2">
            Connections
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-[var(--fg-muted)]">Overall harmony</span>
              <span className="text-[12px] font-mono font-bold tabular-nums text-[var(--fg)]">
                {Math.round(overallHarmony * 100)}%
              </span>
            </div>
            <div className="h-1.5 bg-[var(--border-light)] rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${Math.round(overallHarmony * 100)}%`,
                  background: 'linear-gradient(90deg, #264653, #81b29a, #e07a5f)',
                }}
              />
            </div>
            <div className="grid grid-cols-3 gap-2 mt-2">
              {connectionSummary.harmony > 0 && (
                <div className="text-center p-2 rounded-lg bg-[#e07a5f]/[0.08]">
                  <div className="text-[14px] font-bold" style={{ color: '#e07a5f' }}>{connectionSummary.harmony}</div>
                  <div className="text-[11px] text-[var(--fg-muted)]">Harmony</div>
                </div>
              )}
              {connectionSummary.bridge > 0 && (
                <div className="text-center p-2 rounded-lg bg-[#81b29a]/[0.08]">
                  <div className="text-[14px] font-bold" style={{ color: '#81b29a' }}>{connectionSummary.bridge}</div>
                  <div className="text-[11px] text-[var(--fg-muted)]">Bridge</div>
                </div>
              )}
              {connectionSummary.contrast > 0 && (
                <div className="text-center p-2 rounded-lg bg-[#264653]/[0.08]">
                  <div className="text-[14px] font-bold" style={{ color: '#264653' }}>{connectionSummary.contrast}</div>
                  <div className="text-[11px] text-[var(--fg-muted)]">Contrast</div>
                </div>
              )}
            </div>
            {connectionSummary.classic > 0 && (
              <div className="text-[11px] text-amber-700 bg-amber-50 border border-amber-100 rounded-lg px-2.5 py-1.5 text-center font-medium">
                {connectionSummary.classic} classic pairing{connectionSummary.classic !== 1 ? 's' : ''}
              </div>
            )}
          </div>
        </div>

        {/* Saved blueprints list */}
        {blueprints.length > 0 && (
          <div>
            <button
              onClick={() => setShowSavedList(!showSavedList)}
              className="flex items-center gap-2 w-full mb-2"
            >
              <div className="text-[11px] font-mono uppercase tracking-[0.1em] text-[var(--fg-dim)]">
                Saved ({blueprints.length})
              </div>
              <div className="h-px flex-1 bg-[var(--border-light)]" />
              <span className="text-[11px] text-[var(--fg-dim)]">{showSavedList ? 'hide' : 'show'}</span>
            </button>
            {showSavedList && (
              <div className="space-y-1">
                {blueprints.slice(0, 10).map((bp) => (
                  <div
                    key={bp.id}
                    className="flex items-center gap-2 px-2.5 py-2 rounded-lg border border-[var(--border-light)] hover:bg-[var(--hover-bg)] transition-colors group"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="text-[11px] font-semibold text-[var(--fg)] truncate">{bp.name}</div>
                      <div className="text-[11px] text-[var(--fg-dim)]">
                        {bp.ingredientIds.length} ingredients &middot; {Math.round(bp.metadata.overallHarmony * 100)}% harmony
                      </div>
                    </div>
                    <button
                      onClick={() => { deleteBlueprint(bp.id); toast.success('Blueprint deleted'); }}
                      className="shrink-0 w-5 h-5 rounded flex items-center justify-center text-[var(--fg-dim)] hover:text-red-500 opacity-0 group-hover:opacity-100 transition-all"
                      aria-label={`Delete blueprint ${bp.name}`}
                    >
                      <Trash2 size={11} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* PDF preview hint */}
        <div className="p-3 rounded-xl border border-dashed border-[var(--border)] bg-[var(--hover-bg)]/50">
          <div className="text-[11px] font-semibold text-[var(--fg-muted)] mb-1">PDF Export Preview</div>
          <div className="text-[11px] text-[var(--fg-dim)] leading-relaxed">
            Your exported Blueprint will include the compound graph, all ingredient connections, flavor notes, and AI-generated tasting notes.
          </div>
        </div>
      </div>

      {/* Action buttons */}
      <div className="border-t border-[var(--border-light)] px-4 py-3 space-y-2 bg-white/80 backdrop-blur-sm">
        {isLoggedIn ? (
          <>
            <button
              onClick={handleSave}
              disabled={isSaving || justSaved}
              aria-busy={isSaving}
              className={`w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-[12px] font-bold transition-all active:scale-[0.98] disabled:cursor-not-allowed disabled:active:scale-100 ${
                justSaved
                  ? 'bg-emerald-600 text-white'
                  : isSaving
                  ? 'bg-[var(--fg)] text-white opacity-60'
                  : 'bg-[var(--fg)] text-white hover:bg-[#111]'
              }`}
            >
              {justSaved ? (
                <>
                  <CheckCircle2 size={13} />
                  Blueprint Saved
                </>
              ) : isSaving ? (
                <>
                  <Loader2 size={13} className="animate-spin" />
                  Saving…
                </>
              ) : (
                <>
                  <Save size={13} />
                  {savedId ? 'Update Blueprint' : 'Save Blueprint'}
                </>
              )}
            </button>
            <button
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-[12px] font-semibold border border-[var(--border)] text-[var(--fg)] hover:bg-[var(--hover-bg)] transition-colors active:scale-[0.98]"
            >
              <FileDown size={13} />
              Export as PDF
            </button>
          </>
        ) : (
          <>
            <button
              className="w-full relative flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-[12px] font-bold text-[var(--fg-dim)] bg-[var(--hover-bg)] border border-[var(--border-light)] cursor-not-allowed"
              disabled
            >
              <Lock size={11} />
              Save Blueprint
              <span className="absolute right-3 inline-flex items-center px-1.5 py-px text-[11px] font-bold tracking-wider uppercase rounded-md"
                style={{ background: 'linear-gradient(135deg, #fde68a, #fcd34d)', color: '#92400e' }}>
                Pro
              </span>
            </button>
            <button
              className="w-full relative flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-[12px] font-bold text-[var(--fg-dim)] bg-[var(--hover-bg)] border border-[var(--border-light)] cursor-not-allowed"
              disabled
            >
              <Lock size={11} />
              Export as PDF
              <span className="absolute right-3 inline-flex items-center px-1.5 py-px text-[11px] font-bold tracking-wider uppercase rounded-md"
                style={{ background: 'linear-gradient(135deg, #fde68a, #fcd34d)', color: '#92400e' }}>
                Pro
              </span>
            </button>
            <button
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-[12px] font-bold transition-all hover:brightness-95 hover:shadow-md active:scale-[0.98]"
              style={{ background: 'linear-gradient(135deg, #fde68a, #fbbf24)', color: '#78350f', boxShadow: '0 3px 12px rgba(251,191,36,0.3)' }}
            >
              <Zap size={13} />
              Upgrade to Pro
            </button>
          </>
        )}
      </div>
    </div>
  );
}
