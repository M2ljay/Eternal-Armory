import t, { localizeError } from '../../utils/i18n';
import {
  ConfirmModal, DialogButton, Focusable, PanelSection, PanelSectionRow, showModal,
} from '@decky/ui';
import { call } from '@decky/api';
import {
  Fragment, useCallback, useEffect, useRef, useState, VFC,
} from 'react';
import { FaChevronDown, FaChevronUp } from 'react-icons/fa';

import { KitHint, KitPlate, KitRow, KitSection, KitStyle, KitToggle, PLATE_SELECTOR } from '../KitParts';
import { CORE_LOOK, focusRule } from '../../kitAccess';
import notify from '../../utils/notify';
import useSettings from '../../hooks/useSettings';
import { readApiKey } from '../../hooks/useSGDB';
import {
  COVER_SOURCES, coverSourceOrderKey, coverSourceSettingKey, CoverShape,
  normalizeCoverOrder, ZazaBatchKind, ZazaBatchProgress,
} from '../../utils/zazamastroBatch';
import { ArtworkProviderId, providerLabel } from '../../constants';
import { startBulkArtworkJob, useBulkArtworkJob } from '../../utils/bulkJobStore';
import { HomeRecentFormat, LibraryCoverFormat, refreshLayoutPatches } from '../../patches/layoutPatchController';
import { setInstantLibraryScroll } from '../../patches/instantLibraryScroll';
import { setDisableLibraryLetterHold } from '../../patches/disableLibraryLetterHold';
import { HOME_RECENT_COVER_SETTING_KEY, setHomeRecentCover } from '../../patches/homeRecentCover';

type BulkAction = {
  kind: ZazaBatchKind;
  title: string;
  description: string;
  confirm?: { title: string; body: string; ok: string };
};

const BULK_ACTIONS: BulkAction[] = [
  {
    kind: 'banner920',
    title: t('PA_OPTIMIZE_BANNERS', "Optimize banners"),
    description: t('PA_OPTIMIZE_BANNERS_DESC', 'Adds missing banners and upgrades low-resolution ones to 920 × 430.'),
  },
  {
    kind: 'missingLogos',
    title: t('PA_MISSING_LOGOS', "Missing logos"),
    description: t('PA_MISSING_LOGOS_DESC', 'Adds a logo to games that do not have one.'),
  },
];

const RESET_ACTION: BulkAction = {
  kind: 'resetArtwork',
  title: t('PA_RESTORE_STEAM_ART', "Restore Steam artwork"),
  description: t('PA_REMOVE_CUSTOM_DESC', "Removes all custom artwork."),
  confirm: {
    title: t('PA_REMOVE_ALL_CUSTOM_TITLE', 'Remove all custom artwork?'),
    body: t('PA_RESET_DESC', 'Covers, banners, backgrounds, logos and icons are restored to Steam defaults. Steam downloads them again automatically.'),
    ok: t('PA_REMOVE', "Remove"),
  },
};

const COVER_CARDS: Array<{
  shape: CoverShape;
  title: string;
  subtitle: string;
  replaceKind: ZazaBatchKind;
  missingKind: ZazaBatchKind;
  missingLabel?: string;
  replaceLabel?: string;
  replaceConfirm?: { title: string; body: string; ok: string };
}> = [
  {
    shape: 'portrait',
    title: t('PA_PORTRAIT_COVERS', "Portrait covers"),
    subtitle: t('PA_SOURCE_ORDER_DESC', 'Search active sources in the order below and use the first suitable result.'),
    replaceKind: 'portraitReplace',
    missingKind: 'portraitMissing',
  },
  {
    shape: 'square',
    title: t('PA_SQUARE_COVERS', "Square covers"),
    subtitle: t('PA_SOURCE_ORDER_DESC', 'Search active sources in the order below and use the first suitable result.'),
    replaceKind: 'squareReplace',
    missingKind: 'squareMissing',
  },
  {
    shape: 'hero',
    title: t('PA_BATCH_PERFECT_HERO', 'Perfect Hero'),
    subtitle: t('PA_PERFECT_HERO_QAM_DESC', "A Perfect Hero merges background and logo into one image so the logo stays visible from Home when using Core's theme. ZazaMastro heroes are already prepared; Armory creates the composition automatically for other games."),
    replaceKind: 'perfectHeroReplace',
    missingKind: 'perfectHeroMissing',
    missingLabel: t('PA_APPLY_MISSING', "Apply missing"),
    replaceLabel: t('PA_REGENERATE_ALL', 'Regenerate all'),
    replaceConfirm: {
      title: t('PA_REMAKE_PERFECT_HERO_TITLE', 'Rebuild all Perfect Heroes?'),
      body: t('PA_REMAKE_PERFECT_HERO_DESC', 'All existing Perfect Heroes, including manual ones, will be deleted before rebuilding. Saved backgrounds and completion flags will also be cleared. If rebuilding fails or is cancelled, removed heroes stay removed and the separate logo is restored. Covers, banners and icons are not deleted.'),
      ok: t('PA_REBUILD', 'Rebuild'),
    },
  },
];

const REPLACE_CONFIRM = {
  title: t('PA_REPLACE_ALL_COVERS_TITLE', 'Replace all covers?'),
  body: t('PA_REPLACE_ALL_COVERS_DESC', 'Current covers for all games will be replaced. Games without a new cover remain unchanged.'),
  ok: t('PA_REPLACE', "Replace"),
};

const openExternal = (url: string) => {
  const system = (window as any).SteamClient?.System;
  if (system?.OpenInSystemBrowser) system.OpenInSystemBrowser(url);
  else window.open(url, '_blank');
};

/*
  Quick Access on Core's design brief (Option B): rows straight on the starfield, no boxes. Rows, toggles, the key plate,
  headings and hints come from Core's plugin kit (KitParts); what is left here is Armory's own: the key field inside
  its plate, the source order arrows (compact items: Core's short crimson line on focus) and the batch progress.
*/
// Built when the panel draws, not at load: Core may publish its kit after Armory has loaded.
const qamCss = () => `
.pa-qam,.pa-qam *{box-sizing:border-box}.pa-qam{width:100%;max-width:100%;min-width:0;display:flex;flex-direction:column;gap:2px;padding:0 0 18px;overflow:hidden}
.pa-key-label{display:block;margin-bottom:6px;font-size:13px;color:${CORE_LOOK.hint}}
.pa-secret-box{display:block;width:100%;min-width:0;height:42px;border-bottom:1px solid ${CORE_LOOK.focusPlate};overflow:hidden}
.pa-secret-input{display:block;width:100%;min-width:0;max-width:100%;height:41px;padding:0 2px;border:0;outline:0;background:transparent;color:${CORE_LOOK.text};font:inherit;letter-spacing:.08em;-webkit-text-security:disc}
.pa-source-row{display:grid!important;grid-template-columns:minmax(0,1fr) 44px 44px;gap:2px;align-items:stretch}
.DialogButton.pa-source-move{min-width:0!important;width:44px!important;min-height:56px!important;padding:0!important;border-radius:4px!important;display:flex!important;align-items:center;justify-content:center;background:transparent!important;background-image:none!important;box-shadow:none!important;color:${CORE_LOOK.secondary}!important}
.DialogButton.pa-source-move[disabled]{opacity:.35}
${focusRule(['.DialogButton.pa-source-move.gpfocus', '.DialogButton.pa-source-move:focus-visible'], 'under')}
.pa-progress{min-width:0;display:flex;flex-direction:column;gap:8px;padding:8px 16px 10px}
.pa-progress-track{height:4px;overflow:hidden;border-radius:2px;background:${CORE_LOOK.focusPlate}}
.pa-progress-track>div{height:100%;background:${CORE_LOOK.crimson};transition:width .18s ease}
.pa-progress-copy{display:flex;flex-direction:column;gap:2px;font-size:12px;color:${CORE_LOOK.hint}}
.pa-progress-copy strong{color:${CORE_LOOK.text};font-size:13px;font-weight:500}
.pa-progress-error{color:${CORE_LOOK.crimsonText}}
@media (prefers-reduced-motion: reduce){.pa-progress-track>div{transition:none}}
`;

const Progress: VFC<{ value: ZazaBatchProgress }> = ({ value }) => {
  const percent = value.total ? Math.round((value.processed / value.total) * 100) : 0;
  return (
    <div className="pa-progress" aria-live="polite">
      <div className="pa-progress-track"><div style={{ width: `${percent}%` }} /></div>
      <div className="pa-progress-copy">
        <strong>{value.message}</strong>
        <span>
          {value.total > 0 ? `${value.processed} ${t('PA_OF', 'of')} ${value.total}` : t('PA_IN_PROGRESS', "In progress")}
          {' · '}{t('PA_PROGRESS_SUMMARY', '{changed} applied · {skipped} skipped{failed}').replace('{changed}', String(value.changed)).replace('{skipped}', String(value.skipped)).replace('{failed}', value.failed ? ` · ${value.failed} ${t('PA_ERRORS', 'errors')}` : '')}
          {Boolean(value.removed) && <> · {t('PA_PERFECT_HERO_REMOVED_COUNT', '{count} Perfect Heroes removed').replace('{count}', String(value.removed))}</>}
        </span>
        {value.lastError && <span className="pa-progress-error" role="status">{value.lastError}</span>}
      </div>
    </div>
  );
};

const QuickAccessSettings: VFC = () => {
  const { get, set } = useSettings();
  const [apiKey, setApiKey] = useState('');
  const [savedApiKey, setSavedApiKey] = useState('');
  const [savingApiKey, setSavingApiKey] = useState(false);
  const [cleaningArtwork, setCleaningArtwork] = useState(false);
  const [libraryCoverFormat, setLibraryCoverFormat] = useState<LibraryCoverFormat>('portrait');
  const [homeRecentCover, setHomeRecentCoverState] = useState(false);
  const [centerHomeHero, setCenterHomeHero] = useState(false);
  const [instantLibraryScroll, setInstantLibraryScrollState] = useState(false);
  const [disableLibraryLetterHold, setDisableLibraryLetterHoldState] = useState(false);
  const [sourceFlags, setSourceFlags] = useState<Record<string, boolean>>({});
  const [sourceOrder, setSourceOrder] = useState<Record<CoverShape, ArtworkProviderId[]>>({
    square: COVER_SOURCES.square,
    portrait: COVER_SOURCES.portrait,
    hero: COVER_SOURCES.hero,
  });
  const secretInputRef = useRef<HTMLInputElement>(null);
  const batchProgress = useBulkArtworkJob();

  useEffect(() => {
    void Promise.all([
      readApiKey(),
      get('library_cover_format', 'portrait'),
      get('home_hero_center', false),
      get('instant_library_scroll', false),
      get('disable_library_letter_hold', false),
      get(HOME_RECENT_COVER_SETTING_KEY, false),
    ])
      .then(([key, coverFormat, centerHero, instantScroll, disableLetterHold, storedHomeRecentCover]) => {
        const storedKey = String(key ?? '');
        setApiKey(storedKey);
        setSavedApiKey(storedKey);
        setLibraryCoverFormat(coverFormat === 'square' ? 'square' : 'portrait');
        setCenterHomeHero(centerHero === true);
        setInstantLibraryScrollState(instantScroll === true);
        setDisableLibraryLetterHoldState(disableLetterHold === true);
        setHomeRecentCoverState(storedHomeRecentCover === true);
      })
      .catch(() => undefined);
  }, [get]);

  useEffect(() => {
    void (async () => {
      const shapes: CoverShape[] = ['square', 'portrait', 'hero'];
      const orders = await Promise.all(shapes.map(async (shape) =>
        normalizeCoverOrder(shape, await get(coverSourceOrderKey(shape), null).catch(() => null))));
      setSourceOrder({ square: orders[0], portrait: orders[1], hero: orders[2] });

      const entries = await Promise.all(
        shapes.flatMap((shape) => COVER_SOURCES[shape].map(async (provider) => {
          const key = coverSourceSettingKey(shape, provider);
          const value = await get(key, true).catch(() => true);
          return [key, value !== false] as const;
        }))
      );
      setSourceFlags(Object.fromEntries(entries));
    })();
  }, [get]);

  const toggleSource = useCallback((shape: CoverShape, provider: string) => {
    const key = coverSourceSettingKey(shape, provider);
    setSourceFlags((current) => {
      const next = !(current[key] ?? true);
      void set(key, next, true);
      return { ...current, [key]: next };
    });
  }, [set]);

  const moveSource = useCallback((shape: CoverShape, provider: ArtworkProviderId, delta: number) => {
    setSourceOrder((current) => {
      const list = [...current[shape]];
      const index = list.indexOf(provider);
      const target = index + delta;
      if (index < 0 || target < 0 || target >= list.length) return current;
      list.splice(target, 0, ...list.splice(index, 1));
      void set(coverSourceOrderKey(shape), list, true);
      return { ...current, [shape]: list };
    });
  }, [set]);

  useEffect(() => {
    const input = secretInputRef.current;
    if (!input) return;
    const leaveInput = (event: Event) => {
      event.stopPropagation();
      // Back to the plate around the field (the kit's or Armory's own), as before the field took the focus.
      (input.closest(PLATE_SELECTOR) as HTMLElement | null)?.focus();
    };
    input.addEventListener('vgp_oncancel', leaveInput);
    input.addEventListener('vgp_onok', leaveInput);
    return () => {
      input.removeEventListener('vgp_oncancel', leaveInput);
      input.removeEventListener('vgp_onok', leaveInput);
    };
  }, []);

  const saveApiKey = useCallback(async () => {
    const normalized = apiKey.trim();
    if (normalized === savedApiKey) return;
    setSavingApiKey(true);
    try {
      const result = await call<[string], { saved: boolean }>('save_steamgriddb_api_key', normalized);
      if (!result?.saved) throw new Error(t('PA_KEY_BACKEND_UNCONFIRMED', 'The key was not confirmed by the backend.'));
      setSavedApiKey(normalized);
      notify({ title: 'Armory', body: normalized ? t('PA_KEY_SAVED', "Key saved.") : t('PA_KEY_REMOVED', "Key removed.") });
    } catch (error: any) {
      notify({ title: t('PA_KEY_NOT_SAVED', "API key not saved"), body: localizeError(error, 'PA_TRY_RESTART'), attention: true });
    } finally {
      setSavingApiKey(false);
    }
  }, [apiKey, savedApiKey]);

  const runBulk = useCallback(async (kind: ZazaBatchKind, label: string) => {
    if (batchProgress?.running) return;
    if (kind !== 'resetArtwork') {
      const configuredKey = apiKey.trim() || await readApiKey();
      if (!configuredKey) {
        notify({ title: t('PA_KEY_MISSING', "Missing key"), body: t('PA_ENTER_KEY', "Enter your SteamGridDB key.") });
        return;
      }
    }
    try {
      const result = await startBulkArtworkJob(kind, 2);
      notify({
        title: label,
        body: t('PA_PROGRESS_SUMMARY', '{changed} applied · {skipped} skipped{failed}').replace('{changed}', String(result.changed)).replace('{skipped}', String(result.skipped)).replace('{failed}', result.failed ? ` · ${result.failed} ${t('PA_ERRORS', 'errors')}` : ''),
        durationMs: 5000,
      });
    } catch (error: any) {
      notify({ title: label, body: localizeError(error, 'PA_FAILED'), attention: true, durationMs: 6000 });
    }
  }, [apiKey, batchProgress?.running]);

  const startAction = useCallback((action: BulkAction) => {
    if (!action.confirm) {
      void runBulk(action.kind, action.title);
      return;
    }
    showModal(
      <ConfirmModal
        strTitle={action.confirm.title}
        strDescription={action.confirm.body}
        strOKButtonText={action.confirm.ok}
        strCancelButtonText={t('PA_CANCEL', "Cancel")}
        onOK={() => void runBulk(action.kind, action.title)}
      />
    );
  }, [runBulk]);

  const saveLayout = useCallback(async (
    key: string,
    value: LibraryCoverFormat | HomeRecentFormat | boolean,
    update: (next: any) => void
  ) => {
    update(value);
    await set(key, value, true);
    await refreshLayoutPatches();
  }, [set]);

  const saveInstantScroll = useCallback(async (value: boolean) => {
    setInstantLibraryScrollState(value);
    setInstantLibraryScroll(value);
    await set('instant_library_scroll', value, true);
  }, [set]);

  const saveDisableLetterHold = useCallback(async (value: boolean) => {
    setDisableLibraryLetterHoldState(value);
    setDisableLibraryLetterHold(value);
    await set('disable_library_letter_hold', value, true);
  }, [set]);

  const saveHomeRecentCover = useCallback(async (value: boolean) => {
    setHomeRecentCoverState(value);
    setHomeRecentCover(value);
    await set(HOME_RECENT_COVER_SETTING_KEY, value, true);
  }, [set]);

  const cleanUnusedArtwork = async () => {
    if (cleaningArtwork || batchProgress?.running) return;
    setCleaningArtwork(true);
    try {
      const result = await call<{ removed: number; bytes: number; errors: number; inventoryComplete: boolean }>('clean_unused_artwork');
      const summary = t('PA_CLEAN_UNUSED_RESULT', '{count} files removed ({size} MiB).')
        .replace('{count}', String(result.removed)).replace('{size}', (result.bytes / 1048576).toFixed(1));
      notify({ title: t('PA_CLEAN_UNUSED', 'Clean unused artwork'),
        body: summary + ((!result.inventoryComplete || result.errors) ? ' ' + t('PA_CLEAN_UNUSED_PARTIAL', 'Unavailable libraries and files were kept. Please retry when Steam libraries are accessible.') : ''),
        durationMs: 6000 });
    } catch (error) {
      notify({ title: t('PA_CLEAN_UNUSED', 'Clean unused artwork'), body: localizeError(error, 'PA_FAILED'), attention: true });
    } finally { setCleaningArtwork(false); }
  };

  const coverShapeLabel = libraryCoverFormat === 'square' ? t('PA_SQUARE', "Square") : t('PA_PORTRAIT', "Portrait");

  return (
    <PanelSection>
      <KitStyle />
      <style>{qamCss()}</style>
      <PanelSectionRow>
        <Focusable className="pa-qam" flow-children="vertical">
          <KitHint>{t('PA_TAGLINE', "Covers, backgrounds and logos. Exactly how you want them.")}</KitHint>

          <KitSection title="SteamGridDB" />
          <KitPlate onActivate={() => secretInputRef.current?.focus()}>
            <span className="pa-key-label">{t('PA_PERSONAL_API_KEY', "Personal API key")}</span>
            <span className="pa-secret-box">
              <input
                ref={secretInputRef}
                className="pa-secret-input"
                type="password"
                value={apiKey}
                tabIndex={-1}
                aria-label={t('PA_SGDB_API_KEY', "SteamGridDB API key")}
                autoComplete="new-password"
                autoCapitalize="none"
                spellCheck={false}
                onChange={(event) => setApiKey(event.currentTarget.value)}
              />
            </span>
          </KitPlate>
          <KitRow label={t('PA_GET_KEY', 'Get key')} onActivate={() => openExternal('https://www.steamgriddb.com/profile/preferences/api')} />
          <KitRow
            label={savingApiKey ? t('PA_SAVING', "Saving…") : t('PA_SAVE', "Save")}
            disabled={savingApiKey || apiKey.trim() === savedApiKey}
            onActivate={() => void saveApiKey()}
          />

          {COVER_CARDS.map((card) => (
            <Fragment key={card.shape}>
              <KitSection title={card.title} />
              <KitHint>{card.subtitle}</KitHint>
              {sourceOrder[card.shape].map((provider, index) => {
                const key = coverSourceSettingKey(card.shape, provider);
                const on = sourceFlags[key] ?? true;
                return (
                  <Focusable className="pa-source-row" key={provider} flow-children="horizontal">
                    <KitToggle
                      label={`${index + 1}. ${providerLabel(provider)}`}
                      checked={on}
                      onChange={() => toggleSource(card.shape, provider)}
                    />
                    <DialogButton
                      className="pa-source-move"
                      disabled={index === 0}
                      aria-label={t('PA_MOVE_SOURCE_UP', 'Move source up')}
                      onOKActionDescription={t('PA_MOVE_SOURCE_UP', 'Move source up')}
                      onClick={() => moveSource(card.shape, provider, -1)}
                    >
                      <FaChevronUp />
                    </DialogButton>
                    <DialogButton
                      className="pa-source-move"
                      disabled={index === sourceOrder[card.shape].length - 1}
                      aria-label={t('PA_MOVE_SOURCE_DOWN', 'Move source down')}
                      onOKActionDescription={t('PA_MOVE_SOURCE_DOWN', 'Move source down')}
                      onClick={() => moveSource(card.shape, provider, 1)}
                    >
                      <FaChevronDown />
                    </DialogButton>
                  </Focusable>
                );
              })}
              <KitRow
                label={card.missingLabel ?? t('PA_APPLY_MISSING', "Apply missing")}
                disabled={batchProgress?.running}
                onActivate={() => startAction({
                  kind: card.missingKind,
                  title: `${card.title}: ${t('PA_MISSING', 'missing')}`,
                  description: '',
                })}
              />
              <KitRow
                label={card.replaceLabel ?? t('PA_APPLY_REPLACE', "Apply and replace")}
                disabled={batchProgress?.running}
                onActivate={() => startAction({
                  kind: card.replaceKind,
                  title: `${card.title}: ${t('PA_REPLACEMENT', 'replacement')}`,
                  description: '',
                  confirm: card.replaceConfirm ?? REPLACE_CONFIRM,
                })}
              />
              {(batchProgress?.kind === card.missingKind || batchProgress?.kind === card.replaceKind)
                && <Progress value={batchProgress} />}
            </Fragment>
          ))}

          <KitSection title={t('PA_OTHER_ARTWORK', "Other artwork")} />
          {BULK_ACTIONS.map((action) => (
            <Fragment key={action.kind}>
              <KitRow
                label={action.title}
                description={action.description}
                disabled={batchProgress?.running}
                onActivate={() => startAction(action)}
              />
              {batchProgress?.kind === action.kind && <Progress value={batchProgress} />}
            </Fragment>
          ))}

          <KitSection title={t('PA_APPEARANCE', "Appearance")} />
          <KitRow
            label={t('PA_COVER_SHAPE', 'Cover shape')}
            value={coverShapeLabel}
            onActivate={() => void saveLayout('library_cover_format', libraryCoverFormat === 'square' ? 'portrait' : 'square', setLibraryCoverFormat)}
          />
          <KitToggle
            label={t('PA_HOME_RECENT_COVER', 'Last played game as cover')}
            checked={homeRecentCover}
            onChange={(value) => void saveHomeRecentCover(value)}
          />
          <KitToggle
            label={t('PA_CENTER_HOME_HERO', 'Centered Home hero')}
            description={t('PA_CENTER_HOME_HERO_DESC', "Useful with Core's theme, which aligns the hero to the top.")}
            checked={centerHomeHero}
            onChange={(value) => void saveLayout('home_hero_center', value, setCenterHomeHero)}
          />
          <KitToggle
            label={t('PA_INSTANT_LIBRARY_SCROLL', 'Instant library navigation')}
            description={t('PA_INSTANT_LIBRARY_SCROLL_DESC', 'Moves directly to the focused game instead of smoothly scrolling between library rows.')}
            checked={instantLibraryScroll}
            onChange={(value) => void saveInstantScroll(value)}
          />
          <KitToggle
            label={t('PA_DISABLE_LIBRARY_LETTER_HOLD', 'Disable alphabetical index')}
            description={t('PA_DISABLE_LIBRARY_LETTER_HOLD_DESC', 'Prevents the alphabetical index from opening when you hold Up or Down in the Steam library.')}
            checked={disableLibraryLetterHold}
            onChange={(value) => void saveDisableLetterHold(value)}
          />

          <KitSection title={t('PA_RESET', "Reset")} />
          <KitRow
            label={cleaningArtwork ? t('PA_IN_PROGRESS', 'In progress') : t('PA_CLEAN_UNUSED', 'Clean unused artwork')}
            description={t('PA_CLEAN_UNUSED_DESC', 'Remove cached Perfect Hero and Banner sources for removed games. Steam artwork and original backups are kept.')}
            disabled={cleaningArtwork || batchProgress?.running}
            onActivate={() => void cleanUnusedArtwork()}
          />
          <KitRow
            label={RESET_ACTION.title}
            description={RESET_ACTION.description}
            disabled={batchProgress?.running}
            onActivate={() => startAction(RESET_ACTION)}
          />
          {batchProgress?.kind === 'resetArtwork' && <Progress value={batchProgress} />}
        </Focusable>
      </PanelSectionRow>
    </PanelSection>
  );
};

export default QuickAccessSettings;
