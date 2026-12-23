import { UserProperties } from './analytics-config'
import { GoogleTag } from './google-tag'

/** Who is using the app: remembered until the tag is on the page, and passed on as it changes afterwards. */
export class Visitor {
    private tag: GoogleTag | null = null
    private userId: string | null = null
    private propertiesBeforeStart: UserProperties = {}

    signIn(id: string | null): void {
        // Google asks for null, never a blank id, and nothing at all about a visitor who was never signed in.
        const userId = id?.trim() ? id : null
        if (userId === this.userId) return

        this.userId = userId
        this.tag?.setUserId(userId)
    }

    describe(properties: UserProperties): void {
        if (this.tag) this.tag.setUserProperties(properties)
        else this.propertiesBeforeStart = { ...this.propertiesBeforeStart, ...properties }
    }

    introduceTo(tag: GoogleTag): void {
        this.tag = tag
        if (this.userId !== null) tag.setUserId(this.userId)
        if (Object.keys(this.propertiesBeforeStart).length > 0) tag.setUserProperties(this.propertiesBeforeStart)
        this.propertiesBeforeStart = {}
    }
}
