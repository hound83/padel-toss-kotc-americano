/* Local build, from the repository root. Deployment uses the committed files.
   npm install --prefix scripts --no-package-lock --no-save @floating-ui/dom@1.8.1 @fontsource-variable/inter@5.3.2 @formkit/auto-animate@0.11.0 esbuild@0.28.2 lucide@1.95.0 qrcode@1.5.4 sortablejs@1.15.6 tom-select@2.7.0
   scripts/node_modules/.bin/esbuild scripts/ui-libs.mjs --bundle --platform=browser --minify --outfile=vendor/ui.js --legal-comments=inline
   cp scripts/node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2 vendor/inter.woff2
   Update vendor/LICENSES.txt when changing packages.
*/
import Sortable, { Swap } from 'sortablejs/modular/sortable.esm.js';
import { computePosition, flip, offset, shift, autoUpdate } from '@floating-ui/dom';
import autoAnimate from '@formkit/auto-animate';
import TomSelect from 'tom-select/base';
import QRCode from 'qrcode';
import {
  createElement,
  ArrowLeftRight,
  Plus,
  ClipboardPaste,
  Lock,
  LockOpen,
  Ellipsis,
  Shuffle,
  Check,
  ChevronDown,
  ChevronRight,
  X,
  QrCode,
  SlidersHorizontal,
  Pencil,
  Users,
  Trash2,
  RotateCcw,
  Share2,
  Trophy,
  ChartNoAxesColumn,
  Printer,
  Download,
  FileText,
  MonitorPlay,
  Clock3,
  CircleHelp,
} from 'lucide';
Sortable.mount(new Swap());
const icons = {
  ArrowLeftRight,
  Plus,
  ClipboardPaste,
  Lock,
  LockOpen,
  Ellipsis,
  Shuffle,
  Check,
  ChevronDown,
  ChevronRight,
  X,
  QrCode,
  SlidersHorizontal,
  Pencil,
  Users,
  Trash2,
  RotateCcw,
  Share2,
  Trophy,
  ChartNoAxesColumn,
  Printer,
  Download,
  FileText,
  MonitorPlay,
  Clock3,
  CircleHelp,
};
window.PadelUI = {
  Sortable,
  autoAnimate,
  TomSelect,
  QRCode,
  computePosition,
  flip,
  offset,
  shift,
  autoUpdate,
  icon(name) {
    const svg = createElement(icons[name], { width: 18, height: 18, 'aria-hidden': 'true', 'stroke-width': 1.9 });
    return svg;
  },
};
