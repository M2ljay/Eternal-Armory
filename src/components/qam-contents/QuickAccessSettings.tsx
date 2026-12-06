import t, { localizeError } from '../../utils/i18n';
import {
  ConfirmModal, DialogButton, Field, Focusable, PanelSection, PanelSectionRow, showModal,
} from '@decky/ui';
import { call, toaster } from '@decky/api';
import {
  Fragment, useCallback, useEffect, useRef, useState, VFC,
} from 'react';
import {
  FaChevronDown, FaChevronUp, FaExternalLinkAlt, FaHome, FaImage, FaKey,
  FaArrowsAltV, FaFont, FaMagic, FaThLarge, FaTrash,
} from 'react-icons/fa';

import MenuIcon from '../Icons/MenuIcon';
import { CORE_FOCUS, focusCssText } from '../../utils/coreFocus';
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
  icon: JSX.Element;
  confirm?: { title: string; body: string; ok: string };
};

const BULK_ACTIONS: BulkAction[] = [
  {
    kind: 'banner920',
    title: t('PA_OPTIMIZE_BANNERS', "Optimize banners"),
    description: t('PA_OPTIMIZE_BANNERS_DESC', 'Adds missing banners and upgrades low-resolution ones to 920 × 430.'),
    icon: <FaImage />,
  },
  {
    kind: 'missingLogos',
    title: t('PA_MISSING_LOGOS', "Missing logos"),
    description: t('PA_MISSING_LOGOS_DESC', 'Adds a logo to games that do not have one.'),
    icon: <FaMagic />,
  },
];

const RESET_ACTION: BulkAction = {
  kind: 'resetArtwork',
  title: t('PA_RESTORE_STEAM_ART', "Restore Steam artwork"),
  description: t('PA_REMOVE_CUSTOM_DESC', "Removes all custom artwork."),
  icon: <FaTrash />,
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
    subtitle: t('PA_PERFECT_HERO_QAM_DESC', 'A Perfect Hero merges background and logo into one image so the logo stays visible from Home when using the Playhub CSS Loader profile. ZazaMastro heroes are already prepared; Armory creates the composition automatically for other games.'),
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
        {value.lastError && <span style={{ color: '#EA5A68' }}>{value.lastError}</span>}
      </div>
    </div>
  );
};

// Core's look inside Quick Access (Core by Eternal): gunmetal cards (10 px corners), raised buttons (9 px),
// platinum text, one crimson accent, and Core's one focus standard (coreFocus.ts): list rows take the grey fill
// with the crimson bar at the left, buttons and fields the grey fill with the crimson line underneath, a crimson
// button keeps its crimson and takes a white line. The panel title already names the plugin, so the page opens
// on its first section (Core's 3.4.11 tour 50: the Armory header card repeated it).
// The two id-weight no-ops let these rules win over Core's generic Quick Access button rule.
const QAM = '.pa-qam:not(#pa-core-a):not(#pa-core-b)';
const FOCUSED = ':is(:focus,.gpfocus,:focus-within)';
const C = { gunmetal: '#1A1D21', raised: '#2A2F36', platinum: '#D6DCE4', hint: '#9AA4AE', white: '#FFFFFF', crimson: CORE_FOCUS.bar, crimsonText: '#EA5A68', green: '#6FA37F' };
const ROW = focusCssText('row', { important: true });
const UNDER = focusCssText('under', { important: true });
const PRIMARY = focusCssText('under', { fill: C.crimson, bar: C.white, important: true });
const BUTTON = `background:${C.raised}!important;background-image:none!important;color:${C.platinum}!important;border:0!important;border-radius:9px!important;box-shadow:none!important`;

export const ARMORY_QAM_CSS = [
  '.pa-qam,.pa-qam *{box-sizing:border-box}',
  '.pa-qam{width:100%;max-width:100%;min-width:0;display:flex;flex-direction:column;gap:14px;padding:0 2px 18px;overflow:hidden}',
  `.pa-heading{margin:4px 2px -5px;color:${C.hint};font-size:13px;font-weight:700}`,
  `.pa-help{display:block;margin-top:4px;color:${C.hint};font-size:13px;line-height:1.35}`,
  // List rows (Other artwork, Clean unused): the row form.
  '.pa-list{min-width:0;display:flex;flex-direction:column;gap:7px}',
  `${QAM} .pa-card{width:100%!important;min-width:0!important;min-height:66px!important;height:auto!important;padding:11px 13px 11px 16px!important;${BUTTON}}`,
  `${QAM} .pa-card${FOCUSED}{${ROW}}`,
  `.pa-card strong{display:block;font-size:15px;line-height:1.2;color:${C.white}}`,
  `.pa-card span{display:block;margin-top:4px;color:${C.hint};font-size:13px;line-height:1.35}`,
  `${QAM} .pa-card${FOCUSED} span{color:${C.platinum}!important}`,
  '.pa-card-content{width:100%;min-width:0;display:grid;grid-template-columns:24px minmax(0,1fr);align-items:center;gap:10px;text-align:left}',
  '.pa-card-content>svg{width:19px;height:19px;justify-self:center}',
  '.pa-card-content strong,.pa-card-content span{overflow-wrap:anywhere}',
  // The key: a gunmetal card with the field (line form on focus) and two buttons whose icon sits on the words' line.
  `.pa-key{width:100%;min-width:0;max-width:100%;padding:12px;border:0;background:${C.gunmetal};border-radius:10px;overflow:hidden}`,
  `.pa-secret-focus{display:block;width:100%;min-width:0;max-width:100%;height:44px;border:0;border-radius:9px;outline:0;background:${C.raised};box-shadow:inset 0 -1px 0 ${C.hint};overflow:hidden}`,
  `${QAM} .pa-secret-focus${FOCUSED}{${UNDER}}`,
  `.pa-secret-input{display:block;width:100%;min-width:0;max-width:100%;height:42px;padding:0 12px;border:0;border-radius:9px;outline:0;background:transparent;color:${C.white};caret-color:${C.crimson};font:inherit;letter-spacing:.08em;-webkit-text-security:disc}`,
  '.pa-key-actions{width:100%;min-width:0;display:grid;grid-template-columns:1fr;gap:7px;margin-top:8px}',
  `${QAM} .pa-key-actions button{width:100%!important;min-width:0!important;min-height:44px!important;${BUTTON}}`,
  `${QAM} .pa-key-actions button${FOCUSED}{${UNDER}}`,
  '.pa-button-label{display:inline-flex;align-items:center;justify-content:center;gap:8px;line-height:1.2}',
  '.pa-button-label>svg{flex:none;display:block;width:1em;height:1em;margin:0;position:relative;top:-.06em}',
  // Batch progress: a crimson fill on a raised track.
  `.pa-progress{min-width:0;display:flex;flex-direction:column;gap:8px;padding:12px;border-radius:10px;background:${C.gunmetal}}`,
  `.pa-progress-track{height:6px;overflow:hidden;border-radius:3px;background:${C.raised}}`,
  `.pa-progress-track>div{height:100%;background:${C.crimson};transition:width .18s ease}`,
  `.pa-progress-copy{display:flex;flex-direction:column;gap:2px;font-size:12px;color:${C.hint}}`,
  `.pa-progress-copy strong{color:${C.white};font-size:13px}`,
  // Choices: two buttons in a row (the line form on focus); the chosen one is crimson (white line on focus).
  `.pa-choice{width:100%;min-width:0;padding:11px;border:0;border-radius:10px;background:${C.gunmetal}}`,
  `.pa-choice-label{display:flex;align-items:center;gap:8px;margin-bottom:8px;color:${C.white};font-size:14px}`,
  `.pa-choice-label svg{color:${C.platinum};flex:none}`,
  '.pa-choice-buttons{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}',
  `${QAM} .pa-choice-buttons button,${QAM} .pa-choice-toggle{min-width:0!important;height:42px!important;${BUTTON}}`,
  `${QAM} .pa-choice-toggle{width:100%!important;height:44px!important}`,
  `${QAM} .pa-choice-buttons button${FOCUSED},${QAM} .pa-choice-toggle${FOCUSED}{${UNDER}}`,
  `${QAM} .pa-choice-buttons button.active,${QAM} .pa-choice-toggle.active{background:${C.crimson}!important;color:${C.white}!important}`,
  `${QAM} .pa-choice-buttons button.active${FOCUSED},${QAM} .pa-choice-toggle.active${FOCUSED}{${PRIMARY}}`,
  `.pa-glow{width:100%;min-width:0;padding:12px 12px 12px 16px;border:0;background:${C.gunmetal};border-radius:10px;display:grid;grid-template-columns:minmax(0,1fr) 42px;align-items:center;gap:10px}`,
  `${QAM} .pa-glow${FOCUSED}{${ROW}}`,
  `.pa-glow-label{grid-column:1/-1;font-size:14px;color:${C.white}}`,
  `.pa-glow input[type=range]{width:100%!important;min-width:0!important;margin:0!important;display:block;accent-color:${C.crimson}}`,
  `.pa-glow strong{justify-self:end;font-size:13px;color:${C.platinum};font-variant-numeric:tabular-nums}`,
  // Cover source cards: rows (the row form), each with two move buttons (the line form).
  `.pa-panel{width:100%;min-width:0;padding:12px;border:0;border-radius:10px;background:${C.gunmetal};display:flex;flex-direction:column;gap:10px}`,
  `.pa-panel-head strong{display:block;font-size:15px;color:${C.white}}`,
  `.pa-panel-head span{display:block;margin-top:3px;font-size:13px;line-height:1.35;color:${C.hint}}`,
  '.pa-sources{display:flex;flex-direction:column;gap:5px}',
  '.pa-source-row{display:grid!important;grid-template-columns:minmax(0,1fr) 38px 38px;gap:5px}',
  `${QAM} .pa-source-name{min-width:0!important;min-height:40px!important;height:auto!important;padding:0 10px 0 16px!important;display:grid!important;grid-template-columns:16px minmax(0,1fr) 10px;align-items:center;gap:8px;text-align:left!important;${BUTTON}}`,
  `${QAM} .pa-source-name${FOCUSED}{${ROW}}`,
  '.pa-source-name.off .pa-source-label,.pa-source-name.off .pa-source-index{opacity:.5}',
  `.pa-source-index{font-size:12px;color:${C.hint};font-variant-numeric:tabular-nums}`,
  `.pa-source-label{font-size:14px;line-height:1.25;color:${C.white};white-space:normal;overflow-wrap:anywhere;padding:4px 0}`,
  `.pa-source-dot{justify-self:end;width:9px;height:9px;border-radius:50%;box-sizing:border-box;border:1.5px solid rgba(214,220,228,.45);background:transparent}`,
  `.pa-source-dot.on{border-color:${C.green};background:${C.green}}`,
  `${QAM} .pa-source-move{min-width:0!important;width:38px!important;height:40px!important;padding:0!important;display:flex!important;align-items:center;justify-content:center;${BUTTON}}`,
  `${QAM} .pa-source-move${FOCUSED}{${UNDER}}`,
  `${QAM} .pa-source-move:disabled{opacity:.45!important}`,
  '.pa-panel-actions{display:flex;flex-direction:column;gap:6px}',
  `${QAM} .pa-panel-actions button{width:100%!important;min-width:0!important;height:42px!important;${BUTTON}}`,
  `${QAM} .pa-panel-actions button${FOCUSED}{${UNDER}}`,
  // Restore Steam artwork: a crimson outline at rest, Core's primary danger on focus (crimson fill, white line).
  `${QAM} .pa-danger{width:100%!important;min-width:0!important;min-height:46px!important;border-radius:9px!important;display:flex!important;align-items:center;justify-content:center;gap:9px;background:${C.raised}!important;background-image:none!important;border:0!important;box-shadow:inset 0 0 0 1px ${C.crimson}!important;color:${C.crimsonText}!important;font-weight:600}`,
  `${QAM} .pa-danger${FOCUSED}{${PRIMARY}}`,
].join('');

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
  const secretFocusRef = useRef<HTMLDivElement>(null);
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
      secretFocusRef.current?.focus();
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
      toaster.toast({ title: 'Armory', body: normalized ? t('PA_KEY_SAVED', "Key saved.") : t('PA_KEY_REMOVED', "Key removed."), icon: <MenuIcon /> });
    } catch (error: any) {
      toaster.toast({ title: t('PA_KEY_NOT_SAVED', "API key not saved"), body: localizeError(error, 'PA_TRY_RESTART'), icon: <MenuIcon fill="#ff5d5d" /> });
    } finally {
      setSavingApiKey(false);
    }
  }, [apiKey, savedApiKey]);

  const runBulk = useCallback(async (kind: ZazaBatchKind, label: string) => {
    if (batchProgress?.running) return;
    if (kind !== 'resetArtwork') {
      const configuredKey = apiKey.trim() || await readApiKey();
      if (!configuredKey) {
        toaster.toast({ title: t('PA_KEY_MISSING', "Missing key"), body: t('PA_ENTER_KEY', "Enter your SteamGridDB key."), icon: <FaKey /> });
        return;
      }
    }
    try {
      const result = await startBulkArtworkJob(kind, 2);
      toaster.toast({
        title: label,
        body: t('PA_PROGRESS_SUMMARY', '{changed} applied · {skipped} skipped{failed}').replace('{changed}', String(result.changed)).replace('{skipped}', String(result.skipped)).replace('{failed}', result.failed ? ` · ${result.failed} ${t('PA_ERRORS', 'errors')}` : ''),
        icon: <MenuIcon />,
        duration: 5000,
      });
    } catch (error: any) {
      toaster.toast({ title: label, body: localizeError(error, 'PA_FAILED'), icon: <MenuIcon fill="#ff5d5d" />, duration: 6000 });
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
      toaster.toast({ title: t('PA_CLEAN_UNUSED', 'Clean unused artwork'),
        body: summary + ((!result.inventoryComplete || result.errors) ? ' ' + t('PA_CLEAN_UNUSED_PARTIAL', 'Unavailable libraries and files were kept. Please retry when Steam libraries are accessible.') : ''),
        icon: <MenuIcon />, duration: 6000 });
    } catch (error) {
      toaster.toast({ title: t('PA_CLEAN_UNUSED', 'Clean unused artwork'), body: localizeError(error, 'PA_FAILED'), icon: <MenuIcon fill="#ff5d5d" /> });
    } finally { setCleaningArtwork(false); }
  };

  return (
    <PanelSection>
      <style>{ARMORY_QAM_CSS}</style>
      <PanelSectionRow>
        <div className="pa-qam">
          <div className="pa-heading">SteamGridDB</div>
          <div className="pa-key">
            <Field label={t('PA_PERSONAL_API_KEY', "Personal API key")} childrenLayout="below">
              <Focusable ref={secretFocusRef} className="pa-secret-focus" focusClassName="gpfocus" noFocusRing onActivate={() => secretInputRef.current?.focus()}>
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
              </Focusable>
            </Field>
            <Focusable className="pa-key-actions" flow-children="horizontal">
              <DialogButton onClick={() => openExternal('https://www.steamgriddb.com/profile/preferences/api')}><span className="pa-button-label"><FaExternalLinkAlt aria-hidden="true" /><span>{t('PA_GET_KEY', 'Get key')}</span></span></DialogButton>
              <DialogButton disabled={savingApiKey || apiKey.trim() === savedApiKey} onClick={() => void saveApiKey()}><span className="pa-button-label"><FaKey aria-hidden="true" /><span>{savingApiKey ? t('PA_SAVING', "Saving…") : t('PA_SAVE', "Save")}</span></span></DialogButton>
            </Focusable>
          </div>
          <div className="pa-heading">{t('PA_ARTWORK', "Artwork")}</div>
          {COVER_CARDS.map((card) => (
            <div className="pa-panel" key={card.shape}>
              <div className="pa-panel-head">
                <strong>{card.title}</strong>
                <span>{card.subtitle}</span>
              </div>

              <Focusable className="pa-sources" flow-children="vertical">
                {sourceOrder[card.shape].map((provider, index) => {
                  const key = coverSourceSettingKey(card.shape, provider);
                  const on = sourceFlags[key] ?? true;
                  const label = providerLabel(provider);
                  const state = on ? t('PA_ENABLED', "Enabled") : t('PA_DISABLED', "Disabled");
                  return (
                    <Focusable className="pa-source-row" key={provider} flow-children="horizontal">
                      <DialogButton
                        className={`pa-source-name ${on ? '' : 'off'}`}
                        aria-label={`${label}: ${state}`}
                        aria-pressed={on}
                        onClick={() => toggleSource(card.shape, provider)}
                      >
                        <span className="pa-source-index">{index + 1}</span>
                        <span className="pa-source-label">{label}</span>
                        <span className={`pa-source-dot${on ? ' on' : ''}`} role="img" aria-label={state} title={state} />
                      </DialogButton>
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
              </Focusable>

              <Focusable className="pa-panel-actions" flow-children="vertical">
                <DialogButton
                  disabled={batchProgress?.running}
                  onClick={() => startAction({
                    kind: card.missingKind,
                    title: `${card.title}: ${t('PA_MISSING', 'missing')}`,
                    description: '',
                    icon: <FaImage />,
                  })}
                >
                  {card.missingLabel ?? t('PA_APPLY_MISSING', "Apply missing")}
                </DialogButton>
                <DialogButton
                  disabled={batchProgress?.running}
                  onClick={() => startAction({
                    kind: card.replaceKind,
                    title: `${card.title}: ${t('PA_REPLACEMENT', 'replacement')}`,
                    description: '',
                    icon: <FaImage />,
                    confirm: card.replaceConfirm ?? REPLACE_CONFIRM,
                  })}
                >
                  {card.replaceLabel ?? t('PA_APPLY_REPLACE', "Apply and replace")}
                </DialogButton>
              </Focusable>

              {(batchProgress?.kind === card.missingKind || batchProgress?.kind === card.replaceKind)
                && <Progress value={batchProgress} />}
            </div>
          ))}

          <div className="pa-heading">{t('PA_OTHER_ARTWORK', "Other artwork")}</div>
          <Focusable className="pa-list" flow-children="vertical">
            {BULK_ACTIONS.map((action) => (
              <Fragment key={action.kind}>
                <DialogButton
                  className="pa-card"
                  disabled={batchProgress?.running}
                  onClick={() => startAction(action)}
                >
                  <div className="pa-card-content">
                    {action.icon}
                    <div><strong>{action.title}</strong><span>{action.description}</span></div>
                  </div>
                </DialogButton>
                {batchProgress?.kind === action.kind && <Progress value={batchProgress} />}
              </Fragment>
            ))}
          </Focusable>

          <div className="pa-heading">{t('PA_APPEARANCE', "Appearance")}</div>
          <div className="pa-choice">
            <span className="pa-choice-label"><FaThLarge /> {t('PA_COVER_SHAPE', 'Cover shape')}</span>
            <Focusable className="pa-choice-buttons" flow-children="horizontal">
              <DialogButton className={libraryCoverFormat === 'portrait' ? 'active' : ''} onClick={() => void saveLayout('library_cover_format', 'portrait', setLibraryCoverFormat)}>{t('PA_PORTRAIT', "Portrait")}</DialogButton>
              <DialogButton className={libraryCoverFormat === 'square' ? 'active' : ''} onClick={() => void saveLayout('library_cover_format', 'square', setLibraryCoverFormat)}>{t('PA_SQUARE', "Square")}</DialogButton>
            </Focusable>
          </div>
          <div className="pa-choice">
            <span className="pa-choice-label"><FaImage /> {t('PA_HOME_RECENT_COVER', 'Last played game as cover')}</span>
            <Focusable className="pa-choice-buttons" flow-children="horizontal">
              <DialogButton className={homeRecentCover ? '' : 'active'} onClick={() => void saveHomeRecentCover(false)}>{t('PA_NO', "No")}</DialogButton>
              <DialogButton className={homeRecentCover ? 'active' : ''} onClick={() => void saveHomeRecentCover(true)}>{t('PA_YES', "Yes")}</DialogButton>
            </Focusable>
          </div>
          <div className="pa-choice">
            <span className="pa-choice-label"><FaHome /> {t('PA_CENTER_HOME_HERO', 'Centered Home hero')}</span>
            <span className="pa-help">{t('PA_CENTER_HOME_HERO_DESC', 'Useful with the Playhub theme, which aligns the hero to the top.')}</span>
            <Focusable className="pa-choice-buttons" flow-children="horizontal">
              <DialogButton className={centerHomeHero ? '' : 'active'} onClick={() => void saveLayout('home_hero_center', false, setCenterHomeHero)}>{t('PA_NO', "No")}</DialogButton>
              <DialogButton className={centerHomeHero ? 'active' : ''} onClick={() => void saveLayout('home_hero_center', true, setCenterHomeHero)}>{t('PA_YES', "Yes")}</DialogButton>
            </Focusable>
          </div>
          <div className="pa-choice">
            <span className="pa-choice-label"><FaArrowsAltV /> {t('PA_INSTANT_LIBRARY_SCROLL', 'Instant library navigation')}</span>
            <span className="pa-help">{t('PA_INSTANT_LIBRARY_SCROLL_DESC', 'Moves directly to the focused game instead of smoothly scrolling between library rows.')}</span>
            <Focusable className="pa-choice-buttons" flow-children="horizontal">
              <DialogButton className={instantLibraryScroll ? '' : 'active'} onClick={() => void saveInstantScroll(false)}>{t('PA_NO', "No")}</DialogButton>
              <DialogButton className={instantLibraryScroll ? 'active' : ''} onClick={() => void saveInstantScroll(true)}>{t('PA_YES', "Yes")}</DialogButton>
            </Focusable>
          </div>
          <div className="pa-choice">
            <span className="pa-choice-label"><FaFont /> {t('PA_DISABLE_LIBRARY_LETTER_HOLD', 'Disable alphabetical index')}</span>
            <span className="pa-help">{t('PA_DISABLE_LIBRARY_LETTER_HOLD_DESC', 'Prevents the alphabetical index from opening when you hold Up or Down in the Steam library.')}</span>
            <Focusable className="pa-choice-buttons" flow-children="horizontal">
              <DialogButton className={disableLibraryLetterHold ? '' : 'active'} onClick={() => void saveDisableLetterHold(false)}>{t('PA_NO', "No")}</DialogButton>
              <DialogButton className={disableLibraryLetterHold ? 'active' : ''} onClick={() => void saveDisableLetterHold(true)}>{t('PA_YES', "Yes")}</DialogButton>
            </Focusable>
          </div>
          <div className="pa-heading">{t('PA_RESET', "Reset")}</div>
          <DialogButton className="pa-card" disabled={cleaningArtwork || batchProgress?.running} onClick={() => void cleanUnusedArtwork()}>
            <div className="pa-card-content"><FaTrash /><div>
              <strong>{cleaningArtwork ? t('PA_IN_PROGRESS', 'In progress') : t('PA_CLEAN_UNUSED', 'Clean unused artwork')}</strong>
              <span>{t('PA_CLEAN_UNUSED_DESC', 'Remove cached Perfect Hero and Banner sources for removed games. Steam artwork and original backups are kept.')}</span>
            </div></div>
          </DialogButton>
          <DialogButton
            className="pa-danger"
            disabled={batchProgress?.running}
            onClick={() => startAction(RESET_ACTION)}
          >
            <FaTrash /> {RESET_ACTION.title}
          </DialogButton>
          {batchProgress?.kind === 'resetArtwork' && <Progress value={batchProgress} />}
        </div>
      </PanelSectionRow>
    </PanelSection>
  );
};

export default QuickAccessSettings;
