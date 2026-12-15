import { ASSETS } from './telemetry.js';

export const ASSET_VIEWS = [
  { id: 'dashboard', segment: 'live', label: 'Live' },
  { id: 'twin', segment: 'twin', label: 'Twin' },
  { id: 'analytics', segment: 'events', label: 'Events' },
];

export const WORKSPACE_VIEWS = [
  { id: 'fleet', path: '/', label: 'Overview' },
  { id: 'device', path: '/devices', label: 'Devices' },
  { id: 'settings', path: '/settings', label: 'Settings' },
];

const defaultMachine = 'Motor MK7';
const assetsBySlug = new Map(Object.keys(ASSETS).map(machine => [assetSlug(machine), machine]));
export const eventHistoryAnchor = 'event-history';

function assetSlug(machine) {
  return machine.toLowerCase().replaceAll(' ', '-');
}

export function isAssetView(view) {
  return ASSET_VIEWS.some(item => item.id === view);
}

export function readWorkspaceLocation(input) {
  const url = new URL(input);
  const path = url.pathname.replace(/\/+$/, '') || '/';
  const legacyView = url.searchParams.get('view');
  const queryAsset = url.searchParams.get('asset');
  const assetPath = /^\/assets\/([^/]+)(?:\/([^/]+))?$/.exec(path);
  const asset = assetsBySlug.get(assetPath?.[1]);
  const view = asset
    ? ASSET_VIEWS.find(item => item.segment === assetPath[2])?.id ?? 'dashboard'
    : readUtilityView(path, legacyView, queryAsset);
  const machine = asset ?? (Object.hasOwn(ASSETS, queryAsset) ? queryAsset : defaultMachine);
  const eventHistory = view === 'analytics' && url.hash === `#${eventHistoryAnchor}`;
  return { view, machine, eventHistory, eventId: eventHistory ? url.searchParams.get('event') : null };
}

function readUtilityView(path, legacyView, queryAsset) {
  if (path !== '/') return WORKSPACE_VIEWS.find(item => item.path === path)?.id ?? 'fleet';
  if (isAssetView(legacyView) || WORKSPACE_VIEWS.some(item => item.id === legacyView)) return legacyView;
  return Object.hasOwn(ASSETS, queryAsset) ? 'dashboard' : 'fleet';
}

export function workspaceHref(base, { view, machine = defaultMachine, eventHistory = false, eventId = null }) {
  const url = new URL(base);
  const assetView = ASSET_VIEWS.find(item => item.id === view);
  url.pathname = assetView
    ? `/assets/${assetSlug(machine)}/${assetView.segment}`
    : WORKSPACE_VIEWS.find(item => item.id === view)?.path ?? '/';
  url.searchParams.delete('view');
  if (!assetView && view !== 'fleet' && machine !== defaultMachine) url.searchParams.set('asset', machine);
  else url.searchParams.delete('asset');
  if (eventHistory && eventId) url.searchParams.set('event', eventId);
  else url.searchParams.delete('event');
  url.hash = eventHistory ? eventHistoryAnchor : '';
  return `${url.pathname}${url.search}${url.hash}`;
}

export function activateWorkspaceLink(event, navigate) {
  if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  navigate();
}
