import { Component } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { Router, provideRouter } from '@angular/router'

import { Analytics } from './analytics'
import { AnalyticsConfig } from './analytics-config'
import { provideAnalytics } from './provide-analytics'
import { dataLayerEntries, forgetGoogle, gtagCommands } from './testing/google-globals'

@Component({ template: '' })
class Page {}

const routes = [{ path: 'shop', component: Page, title: 'Shop' }]

function startApp(config: AnalyticsConfig): { router: Router; analytics: Analytics } {
    TestBed.configureTestingModule({
        providers: [provideRouter(routes), provideAnalytics(config)],
    })
    return { router: TestBed.inject(Router), analytics: TestBed.inject(Analytics) }
}

function pushedByTheApp(): unknown[] {
    return dataLayerEntries()
        .filter((entry) => !Array.isArray(entry))
        .slice(1)
}

describe('debugMode: GA4 DebugView without a browser extension', () => {
    afterEach(() => forgetGoogle())

    it('adds debug_mode: true to gtag config, page views and events when on', async () => {
        const { router, analytics } = startApp({ tag: 'gtag', measurementId: 'G-TEST123', debugMode: true })

        analytics.setUser('u-42')
        await router.navigateByUrl('/shop')
        analytics.event('add_to_cart', { currency: 'EUR', value: 12.5 })

        expect(gtagCommands('config')).toEqual([
            ['config', 'G-TEST123', { send_page_view: false, debug_mode: true }],
            ['config', 'G-TEST123', { user_id: 'u-42', send_page_view: false, debug_mode: true }],
        ])
        expect(gtagCommands('event')).toEqual([
            ['event', 'page_view', { page_location: 'http://localhost:3000/shop', page_title: 'Shop', debug_mode: true }],
            ['event', 'add_to_cart', { currency: 'EUR', value: 12.5, debug_mode: true }],
        ])
    })

    it('leaves debug_mode out of gtag config, page views and events when false', async () => {
        const { router, analytics } = startApp({ tag: 'gtag', measurementId: 'G-TEST123', debugMode: false })

        analytics.setUser('u-42')
        await router.navigateByUrl('/shop')
        analytics.event('add_to_cart', { currency: 'EUR', value: 12.5 })

        expect(gtagCommands('config')).toEqual([
            ['config', 'G-TEST123', { send_page_view: false }],
            ['config', 'G-TEST123', { user_id: 'u-42', send_page_view: false }],
        ])
        expect(gtagCommands('event')).toEqual([
            ['event', 'page_view', { page_location: 'http://localhost:3000/shop', page_title: 'Shop' }],
            ['event', 'add_to_cart', { currency: 'EUR', value: 12.5 }],
        ])
    })

    it('adds debug_mode: true to Tag Manager page views and events when on, and omits it when false', async () => {
        const { router, analytics } = startApp({ tag: 'gtm', containerId: 'GTM-TEST', debugMode: true })

        await router.navigateByUrl('/shop')
        analytics.event('add_to_cart', { value: 12.5 })

        expect(pushedByTheApp()).toEqual([
            { event: 'page_view', page_location: 'http://localhost:3000/shop', page_title: 'Shop', debug_mode: true },
            { event: 'add_to_cart', value: 12.5, debug_mode: true },
        ])
    })

    it('leaves debug_mode out of Tag Manager entries when false', async () => {
        const { router, analytics } = startApp({ tag: 'gtm', containerId: 'GTM-TEST', debugMode: false })

        await router.navigateByUrl('/shop')
        analytics.event('add_to_cart', { value: 12.5 })

        expect(pushedByTheApp()).toEqual([
            { event: 'page_view', page_location: 'http://localhost:3000/shop', page_title: 'Shop' },
            { event: 'add_to_cart', value: 12.5 },
        ])
    })

    it('supports debugMode with Tag Manager legacyEventNames too', async () => {
        const { router, analytics } = startApp({
            tag: 'gtm',
            containerId: 'GTM-TEST',
            legacyEventNames: true,
            debugMode: true,
        })

        await router.navigateByUrl('/shop')
        analytics.event('add_to_cart', { event_category: 'shop', value: 12.5 })

        expect(pushedByTheApp()).toEqual([
            { event: 'pageview', page: { path: '/shop', title: 'Shop' }, debug_mode: true },
            {
                event: 'GAEvent',
                eventCategory: 'shop',
                eventAction: 'add_to_cart',
                eventLabel: undefined,
                eventValue: 12.5,
                debug_mode: true,
            },
        ])
    })
})
