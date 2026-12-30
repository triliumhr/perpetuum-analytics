import { Component, PLATFORM_ID } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { Router, provideRouter } from '@angular/router'

import { Analytics } from './analytics'
import { AnalyticsConfig } from './analytics-config'
import { provideAnalytics } from './provide-analytics'
import { dataLayerEntries, forgetGoogle, gtagCommands } from './testing/google-globals'

@Component({ template: '' })
class Page {}

const gtag: AnalyticsConfig = { tag: 'gtag', measurementId: 'G-TEST123' }
const tagManager: AnalyticsConfig = { tag: 'gtm', containerId: 'GTM-TEST' }

function startApp(config: AnalyticsConfig, platform: 'browser' | 'server' = 'browser'): Analytics {
    TestBed.configureTestingModule({
        providers: [
            provideRouter([{ path: 'shop', component: Page, title: 'Shop' }]),
            provideAnalytics(config),
            { provide: PLATFORM_ID, useValue: platform },
        ],
    })
    return TestBed.inject(Analytics)
}

/** Everything gtag.js was told after it was set up. */
const sinceSetUp = () => dataLayerEntries().slice(2)

/** The entries Tag Manager got about the visitor. */
const visitorUpdates = () => dataLayerEntries().filter((entry) => (entry as { event?: string }).event === 'user_update')

const config = (params: object) => ['config', 'G-TEST123', { ...params, send_page_view: false }]

describe('the signed-in visitor, with gtag.js', () => {
    afterEach(() => forgetGoogle())

    it('reports the user id from setUser() on', () => {
        startApp(gtag).setUser('u-1042')

        expect(sinceSetUp()).toEqual([config({ user_id: 'u-1042' })])
    })

    it('clears the user id on sign out', () => {
        const analytics = startApp(gtag)

        analytics.setUser('u-1042')
        analytics.setUser(null)

        expect(sinceSetUp()).toEqual([config({ user_id: 'u-1042' }), config({ user_id: null })])
    })

    it('sends nothing about a visitor who was never signed in', () => {
        startApp(gtag).setUser(null)

        expect(sinceSetUp()).toEqual([])
    })

    it('treats a blank id as signed out, as Google asks', () => {
        const analytics = startApp(gtag)

        analytics.setUser('  ')
        analytics.setUser('u-1042')
        analytics.setUser('')

        expect(sinceSetUp()).toEqual([config({ user_id: 'u-1042' }), config({ user_id: null })])
    })

    it('sets user properties, and clears one with null', () => {
        const analytics = startApp(gtag)

        analytics.setUserProperties({ plan: 'pro', language: 'hr' })
        analytics.setUserProperties({ plan: null })

        expect(sinceSetUp()).toEqual([
            ['set', 'user_properties', { plan: 'pro', language: 'hr' }],
            ['set', 'user_properties', { plan: null }],
        ])
    })
})

describe('the signed-in visitor, with Tag Manager', () => {
    afterEach(() => forgetGoogle())

    it('pushes the user id, and null on sign out, under an event a trigger can use', () => {
        const analytics = startApp(tagManager)

        analytics.setUser('u-1042')
        analytics.setUser(null)

        expect(visitorUpdates()).toEqual([
            { user_id: 'u-1042', event: 'user_update' },
            { user_id: null, event: 'user_update' },
        ])
    })

    it('pushes user properties', () => {
        startApp(tagManager).setUserProperties({ plan: 'pro' })

        expect(visitorUpdates()).toEqual([{ user_properties: { plan: 'pro' }, event: 'user_update' }])
    })

    it('uses the same shape with the 2.x event names', () => {
        startApp({ ...tagManager, legacyEventNames: true }).setUser('u-1042')

        expect(visitorUpdates()).toEqual([{ user_id: 'u-1042', event: 'user_update' }])
    })
})

describe('a visitor known before start()', () => {
    afterEach(() => forgetGoogle())

    it('is introduced after consent and before the first page view', async () => {
        const analytics = startApp({ ...gtag, start: 'manual', consentDefaults: { analytics_storage: 'denied' } })
        await TestBed.inject(Router).navigateByUrl('/shop')

        analytics.setUser('u-1042')
        analytics.setUserProperties({ plan: 'pro' })
        analytics.setUserProperties({ language: 'hr' })
        analytics.updateConsent({ analytics_storage: 'granted' })
        expect(dataLayerEntries()).toEqual([])
        analytics.start()

        expect(gtagCommands('config').at(-1)).toEqual(config({ user_id: 'u-1042' }))
        expect(dataLayerEntries().map((entry) => (entry as unknown[]).slice(0, 2))).toEqual([
            ['consent', 'default'],
            ['js', expect.any(Date)],
            ['config', 'G-TEST123'],
            ['consent', 'update'],
            ['config', 'G-TEST123'],
            ['set', 'user_properties'],
            ['event', 'page_view'],
        ])
        expect(gtagCommands('set')).toEqual([['set', 'user_properties', { plan: 'pro', language: 'hr' }]])
    })

    it('is forgotten when they sign out before start()', () => {
        const analytics = startApp({ ...gtag, start: 'manual' })

        analytics.setUser('u-1042')
        analytics.setUser(null)
        analytics.start()

        expect(sinceSetUp()).toEqual([])
    })

    it('stays in the app on the server', () => {
        const analytics = startApp(gtag, 'server')

        analytics.setUser('u-1042')
        analytics.setUserProperties({ plan: 'pro' })

        expect(dataLayerEntries()).toEqual([])
    })
})

describe('the visitor while analytics is stopped', () => {
    afterEach(() => forgetGoogle())

    it('keeps changes in the app until start() continues', () => {
        const analytics = startApp(tagManager)
        analytics.setUser('u-1042')
        analytics.stop()

        analytics.setUser(null)
        analytics.setUserProperties({ plan: null })
        expect(visitorUpdates()).toHaveLength(1)
        analytics.start()

        expect(visitorUpdates().slice(1)).toEqual([
            { user_id: null, event: 'user_update' },
            { user_properties: { plan: null }, event: 'user_update' },
        ])
    })

    it('sends nothing on continuing when the visitor is the same as before', () => {
        const analytics = startApp(gtag)
        analytics.setUser('u-1042')
        analytics.stop()

        analytics.setUser(null)
        analytics.setUser('u-1042')
        analytics.start()

        expect(sinceSetUp()).toEqual([config({ user_id: 'u-1042' })])
    })
})
