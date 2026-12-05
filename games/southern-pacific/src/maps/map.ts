import { assertExists } from '@tabletop/common'
import { SOUTHERN_PACIFIC } from './southernPacific/map.js'
import type { CityDefinition, LinkDefinition, MapDefinition, RailroadId } from './types.js'

export class SpMap {
    private readonly citiesById: Map<string, CityDefinition>
    private readonly linksById: Map<string, LinkDefinition>

    constructor(readonly definition: MapDefinition) {
        this.citiesById = new Map(definition.cities.map((city) => [city.id, city]))
        this.linksById = new Map(definition.links.map((trackLink) => [trackLink.id, trackLink]))
    }

    get cities(): readonly CityDefinition[] {
        return this.definition.cities
    }

    get links(): readonly LinkDefinition[] {
        return this.definition.links
    }

    home(railroadId: RailroadId): string {
        return this.definition.homes[railroadId]
    }

    city(cityId: string): CityDefinition {
        const found = this.citiesById.get(cityId)
        assertExists(found, `Unknown city ${cityId}`)
        return found
    }

    link(linkId: string): LinkDefinition {
        const found = this.linksById.get(linkId)
        assertExists(found, `Unknown track link ${linkId}`)
        return found
    }

    linksAt(cityId: string): LinkDefinition[] {
        return this.definition.links.filter((candidate) => candidate.ends.includes(cityId))
    }

    otherEnd(trackLink: LinkDefinition, cityId: string): string {
        return trackLink.ends[0] === cityId ? trackLink.ends[1] : trackLink.ends[0]
    }
}

export const SP_MAP = new SpMap(SOUTHERN_PACIFIC)
