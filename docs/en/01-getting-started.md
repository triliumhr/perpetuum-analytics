---
title: Getting started
slug: getting-started
order: 1
summary: Install the package, add one provider and see the first page view in Google Analytics 4.
---

# Getting started

Perpetuum Analytics connects an Angular app to Google Analytics 4 or Google Tag Manager. It is safe with server-side rendering: on the server it does nothing, in the browser it loads the tag and sends a page view after every navigation.

_Formerly `perpetuum-analytics`._ Version 3 continues the 2.x package of that name, by the same author, under a new name and the MIT licence. Coming from 2.x? See [Moving from 2.x](migrating-from-2).

## Requirements

- Angular 21 or 22, standalone or with NgModules
- the Angular router, for automatic page views
- a GA4 measurement id (`G-…`) or a Tag Manager container id (`GTM-…`)

## Install

```bash
npm install @triliumhr/perpetuum-analytics
```

## Add the provider

```ts
// app.config.ts
import { ApplicationConfig } from '@angular/core'
import { provideRouter } from '@angular/router'
import { provideAnalytics } from '@triliumhr/perpetuum-analytics'

import { routes } from './app.routes'

export const appConfig: ApplicationConfig = {
    providers: [provideRouter(routes), provideAnalytics({ tag: 'gtag', measurementId: 'G-XXXXXXXXXX' })],
}
```

That is the whole setup. There is nothing to add to `index.html` and nothing to call from a component.

## One setting in Google Analytics

The package sends a page view for every navigation itself, with the title of the new route. Google Analytics can also count history changes on its own, which would count each navigation twice. Turn that off once:

1. Google Analytics › Admin › Data streams › your web stream
2. Enhanced measurement › the gear icon
3. Page views › Show advanced settings › untick **Page changes based on browser history events** › Save

## See it working

Open the app, then Google Analytics › Reports › Realtime. Every navigation shows as a `page_view` with the page title. For a closer look, use [DebugView](faq#how-do-i-see-events-while-developing).

## Clean addresses

_Since 3.1_

Google gets the page address as the visitor sees it. When an address can carry personal data, such as an e-mail in `?email=`, a token or an order number, clean it with `pageLocation`. It applies to every page view, with gtag.js and with Tag Manager, and to `page` in the 2.x data layer names.

Keep only the query parameters you need and drop the rest:

```ts
provideAnalytics({ tag: 'gtag', measurementId: 'G-XXXXXXXXXX', pageLocation: { keepQueryParams: ['q', 'page'] } })
```

`keepQueryParams: []` drops the whole query. For anything else, pass a function. It gets a copy of the address and returns the one to send, as a `URL` or a string; a relative string resolves against the page:

```ts
provideAnalytics({
    tag: 'gtag',
    measurementId: 'G-XXXXXXXXXX',
    pageLocation: (address) => address.pathname.replace(/^\/orders\/[^/]+/, '/orders/:id'),
})
```

`/orders/HR-2026-0042?email=ana@example.com` then reaches Google as `https://example.com/orders/:id`. Whatever the function returns, the address stays absolute and on the app's own origin, so Google never counts it as another site.

## Route data

A route can also decide on its own how its page view looks, under `data.analytics`: report a pattern such as `'/orders/:id'` instead of the real id, report its own title while the browser tab keeps the full title, or skip the page view altogether for a modal route.

```ts
import { Routes } from '@angular/router'
import { RouteAnalytics } from '@triliumhr/perpetuum-analytics'

export const routes: Routes = [
    {
        path: 'orders/:id',
        component: OrderPage,
        title: orderTabTitle, // browser tab: "Order #HR-2026-0042"
        data: { analytics: { path: '/orders/:id', title: 'Order' } satisfies RouteAnalytics },
    },
    {
        path: 'feedback',
        outlet: 'modal',
        component: FeedbackModal,
        data: { analytics: { skip: true } satisfies RouteAnalytics },
    },
]
```

Child routes inherit `data.analytics` from their parent routes and can override `path`, `title` or `skip`. When `pageLocation` is also set, it cleans the resulting address as usual.

## Strict Content Security Policy

With a nonce-based Content Security Policy, the Google tag script carries the page's nonce, so `script-src` needs no Google host. Give Angular the nonce the way it reads it anyway: the server writes it into the app's root element, next to the same nonce in the `Content-Security-Policy` header.

```html
<app-root ngCspNonce="…"></app-root>
```

Angular reads `ngCspNonce` as `CSP_NONCE`, and the script that `provideAnalytics()` adds gets it. Providing `CSP_NONCE` yourself works the same way. The nonce is new for every response, so it always comes from the server, never from the code of the app.

A policy that works with gtag.js:

```text
script-src 'self' 'nonce-…'; connect-src https://*.google-analytics.com https://*.googletagmanager.com; img-src https://*.google-analytics.com https://*.googletagmanager.com
```

Without `CSP_NONCE` the script carries no nonce, as before. Tags that a Tag Manager container adds itself follow Google's own guide for Content Security Policy with Tag Manager.

## Next

- [Custom events](events) such as `add_to_cart` and `sign_up`
- [Google Tag Manager](tag-manager) instead of gtag.js
- [Consent Mode](consent-mode)
- [How it stays safe with SSR](server-side-rendering)
- [Clean addresses](#clean-addresses) before they reach Google
