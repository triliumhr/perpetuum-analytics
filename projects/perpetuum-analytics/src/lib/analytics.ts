import { DOCUMENT, Location, isPlatformBrowser } from '@angular/common'
import { CSP_NONCE, DestroyRef, Injectable, PLATFORM_ID, inject } from '@angular/core'
import { takeUntilDestroyed } from '@angular/core/rxjs-interop'
import { NavigationEnd, Router } from '@angular/router'
import { filter } from 'rxjs'

import { ANALYTICS_CONFIG, ConsentState, EventParams, UserProperties } from './analytics-config'
import { GoogleTag, installGoogleTag } from './google-tag'
import { CustomEventName, RecommendedEventName, RecommendedEvents } from './recommended-events'
import { cleanedAddress } from './page-location'
import { Visitor } from './visitor'

/** Sends what happens in the app to Google: page views on its own, events when asked. */
@Injectable({ providedIn: 'root' })
export class Analytics {
    private readonly config = inject(ANALYTICS_CONFIG)
    private readonly document = inject(DOCUMENT)
    private readonly nonce = inject(CSP_NONCE, { optional: true })
    private readonly inBrowser = isPlatformBrowser(inject(PLATFORM_ID))
    private readonly router = inject(Router)
    private readonly location = inject(Location)
    private readonly destroyRef = inject(DestroyRef)
    private googleTag: GoogleTag | null = null
    private consentBeforeStart: ConsentState = {}
    private readonly visitor = new Visitor()

    /**
     * Loads the tag and starts page views. provideAnalytics() calls it when the app starts;
     * with `start: 'manual'` the app calls it, for example once the visitor agrees. Calling it again does nothing.
     */
    start(): void {
        if (!this.inBrowser || this.googleTag) return

        this.googleTag = installGoogleTag(this.document, this.config, this.nonce)
        this.passOnConsentGivenBeforeStart()
        this.visitor.introduceTo(this.googleTag)
        this.sendPageViewAfterEachNavigation()
        // A late start finds the visitor already on a page, and that page would otherwise never be counted.
        if (this.router.navigated) this.sendPageView()
    }

    /** Sends a recommended GA4 event, such as `purchase` or `add_to_cart`, with its parameters checked by type. */
    event<Name extends RecommendedEventName>(name: Name, params?: RecommendedEvents[Name]): void
    /** Sends any other event, with free parameters. */
    event<Name extends string>(name: CustomEventName<Name>, params?: EventParams): void
    event(name: string, params: EventParams = {}): void {
        this.googleTag?.event(name, params)
    }

    /** Passes the visitor's consent choice on to Google, for example from the app's own cookie banner. */
    updateConsent(choices: ConsentState): void {
        if (this.googleTag) this.googleTag.updateConsent(choices)
        // A banner may answer before a manual start(); the choice waits for the tag instead of being lost.
        else this.consentBeforeStart = { ...this.consentBeforeStart, ...choices }
    }

    /**
     * Reports the signed-in visitor under this id, so they are counted once across devices; `null` on sign out.
     * Pass an id from your own system, never an e-mail address, a name or other personal data.
     */
    setUser(id: string | null): void {
        this.visitor.signIn(id)
    }

    /** Describes the visitor for reports, for example `{ plan: 'pro', language: 'hr' }`; `null` clears a property. */
    setUserProperties(properties: UserProperties): void {
        this.visitor.describe(properties)
    }

    private passOnConsentGivenBeforeStart(): void {
        if (Object.keys(this.consentBeforeStart).length > 0) this.googleTag?.updateConsent(this.consentBeforeStart)
        this.consentBeforeStart = {}
    }

    private sendPageViewAfterEachNavigation(): void {
        this.router.events
            .pipe(
                filter((event) => event instanceof NavigationEnd),
                takeUntilDestroyed(this.destroyRef)
            )
            // The router sets the route's title right after NavigationEnd, so the page view waits for that turn to finish.
            .subscribe(() => queueMicrotask(() => this.sendPageView()))
    }

    private sendPageView(): void {
        const title = this.document.title
        const routerPath = this.router.url
        const address = new URL(this.location.prepareExternalUrl(routerPath), this.document.location.origin)
        const { pageLocation } = this.config
        if (!pageLocation) {
            this.googleTag?.pageView({ location: address.href, path: routerPath, title })
            return
        }
        const cleaned = cleanedAddress(address, pageLocation)
        this.googleTag?.pageView({ location: cleaned.href, path: cleaned.pathname + cleaned.search + cleaned.hash, title })
    }
}
