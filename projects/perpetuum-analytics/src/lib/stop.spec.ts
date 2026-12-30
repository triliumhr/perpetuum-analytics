import { Component, PLATFORM_ID } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { Router, provideRouter } from '@angular/router'

import { Analytics } from './analytics'
import { AnalyticsConfig } from './analytics-config'
import { provideAnalytics } from './provide-analytics'
import { dataLayerEntries, forgetGoogle, gtagCommands, scriptsLoadedFrom } from './testing/google-globals'

@Component({ template: '' })
class Page {}

const routes = [
    { path: '', component: Page, title: 'Home' },
    { path: 'shop', component: Page, title: 'Shop' },
]

const googleAnalytics: AnalyticsConfig = { tag: 'gtag', measurementId: 'G-TEST123' }

async function startAppOnShop(config: AnalyticsConfig = googleAnalytics, platform: 'browser' | 'server' = 'browser') {
    TestBed.configureTestingModule({
        providers: [provideRouter(routes), provideAnalytics(config), { provide: PLATFORM_ID, useValue: platform }],
    })
    const router = TestBed.inject(Router)
    await router.navigateByUrl('/shop')
    await pageViewsSettle()
    return { router, analytics: TestBed.inject(Analytics) }
}

/** The router sets the title right after NavigationEnd; the page view follows in the next microtask. */
const pageViewsSettle = () => new Promise<void>((resolve) => setTimeout(resolve))

/** Google's own switch: while `window['ga-disable-<measurement id>']` is true, gtag.js sends nothing for that id. */
const googleSwitchedOff = (measurementId: string) => Reflect.get(window, `ga-disable-${measurementId}`) === true

const pageViews = () => gtagCommands('event').filter((command) => command[1] === 'page_view')

describe('stop()', () => {
    afterEach(() => {
        forgetGoogle()
        Reflect.deleteProperty(window, 'ga-disable-G-TEST123')
    })

    it('sends no page view and no event once the visitor withdraws consent', async () => {
        const { router, analytics } = await startAppOnShop()
        const sentBeforeStop = dataLayerEntries().length

        analytics.stop()
        await router.navigateByUrl('/')
        await pageViewsSettle()
        analytics.event('add_to_cart', { value: 12.5 })

        expect(dataLayerEntries()).toHaveLength(sentBeforeStop)
    })

    it("turns Google's own switch off for the measurement id, so gtag.js itself goes quiet", async () => {
        const { analytics } = await startAppOnShop()
        expect(googleSwitchedOff('G-TEST123')).toBe(false)

        analytics.stop()

        expect(googleSwitchedOff('G-TEST123')).toBe(true)
    })

    it('still passes a consent choice on to Google while stopped', async () => {
        const { analytics } = await startAppOnShop()

        analytics.stop()
        analytics.updateConsent({ analytics_storage: 'denied' })

        expect(gtagCommands('consent')).toEqual([['consent', 'update', { analytics_storage: 'denied' }]])
    })

    it('continues on start(): the switch is back on and the tag is not loaded a second time', async () => {
        const { router, analytics } = await startAppOnShop()

        analytics.stop()
        analytics.start()
        await router.navigateByUrl('/')
        await pageViewsSettle()
        analytics.event('add_to_cart', { value: 12.5 })

        expect(googleSwitchedOff('G-TEST123')).toBe(false)
        expect(scriptsLoadedFrom('googletagmanager.com')).toHaveLength(1)
        expect(pageViews().map((command) => command[2])).toEqual([
            { page_location: 'http://localhost:3000/shop', page_title: 'Shop' },
            { page_location: 'http://localhost:3000/', page_title: 'Home' },
        ])
        expect(gtagCommands('event').at(-1)).toEqual(['event', 'add_to_cart', { value: 12.5 }])
    })

    it('counts the page the visitor reached while stopped, once, when start() continues', async () => {
        const { router, analytics } = await startAppOnShop()

        analytics.stop()
        await router.navigateByUrl('/')
        await pageViewsSettle()
        analytics.start()

        expect(pageViews().map((command) => command[2])).toEqual([
            { page_location: 'http://localhost:3000/shop', page_title: 'Shop' },
            { page_location: 'http://localhost:3000/', page_title: 'Home' },
        ])
    })

    it('counts a page once when the visitor stops and continues without leaving it', async () => {
        const { analytics } = await startAppOnShop()

        analytics.stop()
        analytics.start()

        expect(pageViews()).toHaveLength(1)
    })

    it('treats a second stop() as done already', async () => {
        const { analytics } = await startAppOnShop()

        analytics.stop()
        analytics.stop()
        analytics.start()

        expect(googleSwitchedOff('G-TEST123')).toBe(false)
        expect(pageViews()).toHaveLength(1)
    })

    it('does nothing before a manual start(), and start() then begins as usual', async () => {
        const { analytics } = await startAppOnShop({ ...googleAnalytics, start: 'manual' })

        analytics.stop()
        expect(googleSwitchedOff('G-TEST123')).toBe(false)
        expect(dataLayerEntries()).toEqual([])
        analytics.start()

        expect(scriptsLoadedFrom('googletagmanager.com')).toHaveLength(1)
        expect(pageViews()).toHaveLength(1)
    })

    it('stays quiet on the server', async () => {
        const { analytics } = await startAppOnShop(googleAnalytics, 'server')

        analytics.stop()
        analytics.start()

        expect(googleSwitchedOff('G-TEST123')).toBe(false)
        expect(dataLayerEntries()).toEqual([])
    })

    it('with Google Tag Manager, pushes nothing to the data layer until start() continues', async () => {
        const { router, analytics } = await startAppOnShop({ tag: 'gtm', containerId: 'GTM-TEST' })
        const pushedBeforeStop = dataLayerEntries().length

        analytics.stop()
        await router.navigateByUrl('/')
        await pageViewsSettle()
        analytics.event('add_to_cart', { value: 12.5 })
        expect(dataLayerEntries()).toHaveLength(pushedBeforeStop)
        analytics.start()

        expect(dataLayerEntries().at(-1)).toEqual({ event: 'page_view', page_location: 'http://localhost:3000/', page_title: 'Home' })
        expect(scriptsLoadedFrom('googletagmanager.com')).toHaveLength(1)
    })
})
