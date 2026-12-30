import { UserProperties } from './analytics-config'
import { GoogleTag } from './google-tag'

/** Who is using the app: passed on to the tag as it changes, and remembered while there is no tag to tell. */
export class Visitor {
    private tag: GoogleTag | null = null
    private userId: string | null = null
    private reportedUserId: string | null = null
    private waitingProperties: UserProperties = {}

    signIn(id: string | null): void {
        // Google asks for null, never a blank id, and nothing at all about a visitor who was never signed in.
        this.userId = id?.trim() ? id : null
        this.passOnUserId()
    }

    describe(properties: UserProperties): void {
        this.waitingProperties = { ...this.waitingProperties, ...properties }
        this.passOnProperties()
    }

    /** The tag is on the page and may be told, after start() or when it continues. */
    introduceTo(tag: GoogleTag): void {
        this.tag = tag
        this.passOnUserId()
        this.passOnProperties()
    }

    /** After stop() nothing about the visitor leaves the app. */
    withdraw(): void {
        this.tag = null
    }

    private passOnUserId(): void {
        if (!this.tag || this.userId === this.reportedUserId) return

        this.tag.setUserId(this.userId)
        this.reportedUserId = this.userId
    }

    private passOnProperties(): void {
        if (!this.tag || Object.keys(this.waitingProperties).length === 0) return

        this.tag.setUserProperties(this.waitingProperties)
        this.waitingProperties = {}
    }
}
