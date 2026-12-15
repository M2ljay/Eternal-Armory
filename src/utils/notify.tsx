import { toaster } from '@decky/api';

import MenuIcon from '../components/Icons/MenuIcon';
import { CORE_LOOK, kitToast, KIT_SENDER, type ToastOptions } from '../kitAccess';

/**
 * Every toast Armory shows. Through Core's toaster (Core's mark, "Core · Armory · <title>") when Core's plugin kit is
 * there; otherwise the same text through the loader's toaster with Armory's icon, crimson for a failure.
 */
export default function notify(options: ToastOptions): void {
  if (kitToast(options)) return;
  try {
    toaster.toast({
      title: options.title || KIT_SENDER,
      body: options.body,
      icon: <MenuIcon fill={options.attention ? CORE_LOOK.crimson : undefined} />,
      ...(typeof options.durationMs === 'number' ? { duration: options.durationMs } : {}),
    });
  } catch { /* A toast that cannot be shown never breaks the action that asked for it. */ }
}
