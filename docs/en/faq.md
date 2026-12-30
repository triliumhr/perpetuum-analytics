---
title: FAQ
slug: faq
order: 9
summary: Short answers to the questions people ask most.
---

# FAQ

### Does it work with server-side rendering?

Yes, that is what it was built for. On the server it does nothing; in the browser it starts after hydration. See [Server-side rendering](server-side-rendering).

### Why do I see every page view twice?

Google Analytics also counts history changes by itself. Turn off **Page changes based on browser history events** in the enhanced measurement settings of the web stream, as in [Getting started](getting-started#one-setting-in-google-analytics). With Tag Manager, also check that the `index.html` snippet is gone.

Google can take an hour or more to apply the change to the tag it serves, so the second page view may keep arriving for a while after you save. You can tell the two apart in the network tab: the package's page view carries `_ee=1`, while the one from history events comes a few seconds later without it.

### Does it work with NgModules?

Yes. Put `provideAnalytics()` in the `providers` of the root module and add `TrackEvent` to the `imports` of the module that uses the directive.

### Does it work without zone.js?

Yes. The package uses no zone.js API, and a spec runs it in a zoneless app.

### Do I need the router?

For automatic page views, yes: they follow the router's navigations. Custom events work without it.

### How do I see events while developing?

Pass `debugMode: isDevMode()` to `provideAnalytics()`: it sends `debug_mode: true` with the tag configuration and every event, so they appear in Google Analytics › Admin › DebugView without a browser extension. When `debugMode` is `false` or omitted, `debug_mode` is left out, as Google requires. You can also install the Google Analytics Debugger extension in Chrome, or with Tag Manager open the container in Preview mode (Tag Assistant).

### Is the query string sent to Google?

By default yes: `page_location` is the full address, as Google's own tag sends it. Since 3.1, `pageLocation` keeps only the query parameters you list, or cleans the address with your own function, for example to mask an order number in the path. See [Clean addresses](getting-started#clean-addresses).

### Can I use the e-mail address as the user id?

No. Google Analytics does not accept personal data. Pass an id that only your own system can connect to a person. See [User id and user properties](events#user-id-and-user-properties).

### Does it set cookies?

The package itself sets none. The Google tag sets the GA4 cookies, unless Consent Mode says `analytics_storage: 'denied'`.

### Can I use it with my own cookie banner?

Yes. Pass the choice to `updateConsent()`; any banner or consent tool that reports the visitor's choice works. See [Consent Mode](consent-mode).

### Can a visitor withdraw consent later?

Yes. Since 3.2, `analytics.stop()` sends nothing more to Google until the next `analytics.start()`; pass the choice on with `updateConsent()` first. See [When the visitor changes their mind](consent-mode#when-the-visitor-changes-their-mind).

### What about Content Security Policy?

With a nonce-based policy, give Angular the page's nonce (`ngCspNonce` on the root element, or `CSP_NONCE`) and the Google tag script carries it, so `script-src` needs no Google host. See [Strict Content Security Policy](getting-started#strict-content-security-policy). With a host-based policy, allow `https://www.googletagmanager.com` in `script-src`. Either way, allow the Google Analytics hosts in `connect-src` and `img-src`.

### I use 2.x. Do I have to move?

Not right away: 2.x keeps working and gets security fixes until 30 April 2027, with no new features and no new Angular versions. Version 3 keeps what 2.x did and brings Tag Manager without a snippet, Consent Mode, SSR safety and the MIT licence. See [Moving from 2.x](migrating-from-2).
