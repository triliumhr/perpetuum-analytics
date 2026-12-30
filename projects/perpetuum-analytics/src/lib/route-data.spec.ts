import { Component } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { Router, RouterOutlet, Routes, provideRouter } from '@angular/router'

import { RouteAnalytics, provideAnalytics } from '../public-api'
import { Analytics } from './analytics'
import { AnalyticsConfig } from './analytics-config'
import { dataLayerEntries, forgetGoogle, gtagCommands } from './testing/google-globals'

@Component({ template: '' })
class Page {}

@Component({ imports: [RouterOutlet], template: '<router-outlet /><router-outlet name="modal" />' })
class Shell {}

const pageViews = () => gtagCommands('event').filter((command) => command[1] === 'page_view')

/** The router sets the title right after NavigationEnd; the page view follows in the next microtask. */
const pageViewsSettle = () => new Promise<void>((resolve) => setTimeout(resolve))

function startApp(routes: Routes, config: AnalyticsConfig = { tag: 'gtag', measurementId: 'G-TEST123' }): Router {
    TestBed.configureTestingModule({
        providers: [provideRouter(routes), provideAnalytics(config)],
    })
    return TestBed.inject(Router)
}

describe('route data: rename, retitle or skip a page view', () => {
    afterEach(() => forgetGoogle())

    it('reports the custom path from route data instead of the browser path', async () => {
        const analytics: RouteAnalytics = { path: '/orders/:id' }
        const router = startApp([{ path: 'orders/:id', component: Page, title: 'Order', data: { analytics } }])

        await router.navigateByUrl('/orders/HR-2026-0042?utm_source=newsletter')
        await pageViewsSettle()

        expect(pageViews()).toEqual([
            ['event', 'page_view', { page_location: 'http://localhost:3000/orders/:id?utm_source=newsletter', page_title: 'Order' }],
        ])
    })

    it('normalises a custom path without a leading slash and respects an explicit query in it', async () => {
        const router = startApp([
            { path: 'invoices/:id', component: Page, title: 'Invoice', data: { analytics: { path: 'invoices/:id' } } },
            { path: 'reset/:token', component: Page, title: 'Reset', data: { analytics: { path: '/reset?step=done' } } },
        ])

        await router.navigateByUrl('/invoices/99')
        await pageViewsSettle()
        await router.navigateByUrl('/reset/secret-token?email=ana@example.com')
        await pageViewsSettle()

        expect(pageViews().map((command) => command[2])).toEqual([
            { page_location: 'http://localhost:3000/invoices/:id', page_title: 'Invoice' },
            { page_location: 'http://localhost:3000/reset?step=done', page_title: 'Reset' },
        ])
    })

    it('combines route path with pageLocation and Tag Manager legacyEventNames', async () => {
        const router = startApp([{ path: 'orders/:id', component: Page, title: 'Order', data: { analytics: { path: '/orders/:id' } } }], {
            tag: 'gtm',
            containerId: 'GTM-TEST',
            legacyEventNames: true,
            pageLocation: { keepQueryParams: ['q'] },
        })

        await router.navigateByUrl('/orders/42?q=bura&email=ana@example.com')
        await pageViewsSettle()

        expect(dataLayerEntries()).toContainEqual({
            event: 'pageview',
            page: { path: '/orders/:id?q=bura', title: 'Order' },
        })
    })

    it('reports the custom title from route data while leaving document.title untouched', async () => {
        const router = startApp([
            {
                path: 'orders/:id',
                component: Page,
                title: 'Order #HR-2026-0042',
                data: { analytics: { path: '/orders/:id', title: 'Order details' } },
            },
        ])

        await router.navigateByUrl('/orders/HR-2026-0042')
        await pageViewsSettle()

        expect(document.title).toBe('Order #HR-2026-0042')
        expect(pageViews()).toEqual([
            ['event', 'page_view', { page_location: 'http://localhost:3000/orders/:id', page_title: 'Order details' }],
        ])
    })

    it('skips the page view when route data sets skip: true, including on a modal outlet route', async () => {
        const router = startApp([
            {
                path: '',
                component: Shell,
                children: [
                    { path: 'shop', component: Page, title: 'Shop' },
                    { path: 'preview', component: Page, title: 'Preview', data: { analytics: { skip: true } } },
                    { path: 'feedback', outlet: 'modal', component: Page, data: { analytics: { skip: true } } },
                ],
            },
        ])

        await router.navigateByUrl('/shop')
        await pageViewsSettle()
        await router.navigateByUrl('/preview')
        await pageViewsSettle()
        await router.navigateByUrl('/shop(modal:feedback)')
        await pageViewsSettle()

        expect(pageViews()).toEqual([['event', 'page_view', { page_location: 'http://localhost:3000/shop', page_title: 'Shop' }]])
    })

    it('skips the initial page view on a manual start() when the current route has skip: true', async () => {
        const router = startApp([{ path: 'modal', component: Page, title: 'Modal', data: { analytics: { skip: true } } }], {
            tag: 'gtag',
            measurementId: 'G-TEST123',
            start: 'manual',
        })

        await router.navigateByUrl('/modal')
        await pageViewsSettle()
        TestBed.inject(Analytics).start()

        expect(pageViews()).toEqual([])
    })

    it('inherits parent route analytics on child routes and lets a child override path, title or skip', async () => {
        const router = startApp([
            {
                path: 'account',
                component: Shell,
                data: { analytics: { title: 'Account', skip: true } },
                children: [
                    { path: 'secret', component: Page, title: 'Secret token' },
                    {
                        path: 'orders/:id',
                        component: Page,
                        title: 'Order #42',
                        data: { analytics: { skip: false, path: '/account/orders/:id' } },
                    },
                    {
                        path: 'profile',
                        component: Page,
                        title: 'Ana Profile',
                        data: { analytics: { skip: false, title: 'Account profile' } },
                    },
                ],
            },
        ])

        await router.navigateByUrl('/account/secret')
        await pageViewsSettle()
        await router.navigateByUrl('/account/orders/42')
        await pageViewsSettle()
        await router.navigateByUrl('/account/profile')
        await pageViewsSettle()

        expect(pageViews().map((command) => command[2])).toEqual([
            { page_location: 'http://localhost:3000/account/orders/:id', page_title: 'Account' },
            { page_location: 'http://localhost:3000/account/profile', page_title: 'Account profile' },
        ])
    })
})
