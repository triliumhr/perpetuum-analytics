import { Component, inject } from '@angular/core'
import { RouterLink, RouterOutlet } from '@angular/router'
import { Analytics } from '@triliumhr/perpetuum-analytics'

@Component({
    imports: [RouterOutlet, RouterLink],
    selector: 'app-root',
    template: `
        <nav>
            <a routerLink="/">Home</a>
            <a routerLink="/shop">Shop</a>
        </nav>
        <section aria-label="Cookie choice">
            <button type="button" (click)="allowStatistics()">Allow statistics</button>
            <button type="button" (click)="stopStatistics()">Stop statistics</button>
        </section>
        <router-outlet />
    `,
})
export class App {
    private readonly analytics = inject(Analytics)

    constructor() {
        // The demo has no accounts; opened with ?user=<id>, it behaves as if that visitor were signed in.
        const user = new URLSearchParams(globalThis.location?.search).get('user')
        this.analytics.setUser(user)
    }

    protected allowStatistics(): void {
        this.analytics.updateConsent({ analytics_storage: 'granted' })
        // With start: 'manual' this loads the tag now; when it has already started, it does nothing.
        this.analytics.start()
    }

    protected stopStatistics(): void {
        // The visitor changed their mind: Google hears the choice first, then nothing more is sent.
        this.analytics.updateConsent({ analytics_storage: 'denied' })
        this.analytics.stop()
    }
}
