import { ActivatedRouteSnapshot } from '@angular/router'

/** How a route customises or skips its page view under `data: { analytics: … }`. */
export interface RouteAnalytics {
    /** Reports this path instead of the navigated path, for example `'/orders/:id'`. */
    readonly path?: string
    /** Reports this title instead of `document.title`. */
    readonly title?: string
    /** When `true`, sends no page view while this route is active, for example on a modal route. */
    readonly skip?: boolean
}

/** Reads and merges `data['analytics']` from the root down through active child and outlet routes. */
export function readRouteAnalytics(root: ActivatedRouteSnapshot): RouteAnalytics {
    let combined: RouteAnalytics = {}
    const snapshots: ActivatedRouteSnapshot[] = [root]
    for (const snapshot of snapshots) {
        const entry = snapshot.data['analytics'] as RouteAnalytics | undefined
        if (entry) combined = { ...combined, ...entry }
        snapshots.push(...snapshot.children)
    }
    return combined
}

/** Replaces the router URL's pathname with `customPath`, keeping the query and hash unless `customPath` gives its own. */
export function resolvedRouterPath(routerUrl: string, customPath: string | undefined): string {
    if (!customPath) return routerUrl
    const path = customPath.startsWith('/') ? customPath : `/${customPath}`
    if (/[?#]/.test(path)) return path
    const current = new URL(routerUrl, 'http://n')
    return path + current.search + current.hash
}
