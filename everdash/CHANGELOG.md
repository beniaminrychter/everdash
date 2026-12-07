# Changelog

## 0.6.2

- Persist tablet registration across iOS standalone PWA reboots and cold restarts by setting explicit cookie expiry with a 400-day sliding lifetime, mirroring the signed device token across `localStorage`, `IndexedDB`, and `CacheStorage`, and automatically re-issuing the session cookie via the `X-EverDash-Device` header.
- Keep admin card edit previews at natural tablet size inside a scrollable container instead of scaling wide cards down.
- Apply device safe-area inset padding across standard and fullscreen modals (including headerless fullscreen sheets and narrow mobile viewports) so modal content stays clear of notches and home indicators.

## 0.6.1

- Replace the Napper time scroll wheel with iOS 12–safe Hour/Minute stepper controls (with press-and-hold repeat and quick offset buttons) so picking timestamps works reliably on legacy Safari without snapping back.
- Keep modal headers sticky at the top of standard and fullscreen modals so the close button always remains reachable while scrolling.
- Automatically trigger a hard reload on connected tablets when a new EverDash build is deployed via Home Assistant or Docker, clearing old service worker and app caches with a reload-loop guard.
- Fix the **Napper** card and modal responsive layout on narrow phone viewports so the 1-row banner stacks cleanly into a readable status row and full-width action buttons.

## 0.6.0

- Add the **Napper** baby sleep card with live sleep/wake status, sleep schedule countdowns, a daily log modal with time-wheel editing, and automatic Home Assistant entity setup.
- Redesign the **Pstryk** energy card with a mini bar horizon chart across all card sizes, a detailed hourly price chart modal, and `ha_Pstryk` automatic entity discovery in the editor.
- Remove focus outlines and focus rings across the tablet UI, dashboard widgets, and editor canvas preview.

## 0.5.0

- Make weather cards clickable to open a full-screen weather forecast view with current conditions, detailed metrics, a 24-hour temperature curve, scrollable hourly strip, and multi-day forecast with temperature range bars.
- Replace the **Header style** selector with a **Hide view switcher from main screen** option that places sensor badges inline with the Settings button and moves view switching into Settings.
- Refine **Compact** mode to keep standard grid and page spacing while using shorter cards (`84px`) and slightly smaller icon buttons (`46px`).
- Show `View - Section` above the card name in modal headers when an entity belongs to a section.
- Automatically scroll scrolled-down views back to the top and close the Settings modal after 30 seconds of inactivity.

## 0.4.0

- Rebuild the light color picker with spectrum Color, Kelvin Temperature, and Swatch tabs, plus server-persisted favorite swatches shared across devices.
- Auto-close the light modal after 30 seconds of inactivity, and toggle on/off-only lights directly without opening a modal.
- Replace the Scene card prompt with a subtle Scene/Scena label.
- Add the Admin **Theme** page with a **Compact** card density option and four header styles (Standard, Inline badges, View tabs, and Status bar with live clock).
- Add **Start on new row** and draggable **Spacer** cards for free horizontal and row layout control in the dashboard editor.

## 0.3.0

- Use the admin in English or Polish, with an automatic language option.
- Review draft changes against the saved dashboard in a JSON diff.
- Use the admin on smaller screens and add temperature badges directly from the dashboard preview.
- Check local and external dashboard address reachability when pairing tablets.
- Use consistent on and off colors across tablet switches and accessories.

## 0.2.8

- Resolve IPv6 tablet clients to internal IPv4 addresses for device access and admin display.
- Remove Safari 12 tap focus outlines and confirm device unregister actions.

## 0.2.7

- Add Home Assistant sidebar **Ingress** (`ingress: true` on internal port `8099`, admin-only) so the EverDash builder opens directly from Home Assistant with no separate sign-in.
- Automatically connect to Home Assistant Core via `SUPERVISOR_TOKEN` when running as a Home Assistant App, keeping direct tablet traffic on port `8095` (or your configured Network port override) without Ingress session timeouts.

## 0.2.6

- Enable `host_network: true` for the Home Assistant App and bind the server dual-stack (`::` with `0.0.0.0` fallback) so `.local` mDNS hostnames work over both IPv6 and IPv4 without bridge proxy resets.
- Preserve **Network** port `8095/tcp` overrides under host networking by reading the configured port from Home Assistant Supervisor on container startup.

## 0.2.5

- Fix iOS 12 / Safari 12 standalone PWA device registration by omitting `SameSite` for WebKit 12 clients and using `SameSite=Lax` for tablet session cookies, and surface an error if a browser fails to keep the session cookie.
- Add a dimmed force-reload button in the bottom-right corner of the device registration screen to clear the service worker and app caches.

## 0.2.4

- Add Home Assistant Apps packaging (`repository.yaml` and `everdash/config.yaml`) using the published `ghcr.io/beniaminrychter/everdash` multi-architecture image.
- Expose port `8095/tcp` for the tablet dashboard (`/`) and admin builder (`/admin/`) with Web UI launch and `/health` watchdog support.
