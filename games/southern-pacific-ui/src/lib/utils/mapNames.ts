import { SP_MAP, railroadDefinition, type RailroadId } from '@tabletop/southern-pacific'

export function cityName(cityId: string): string {
    return SP_MAP.city(cityId).name
}

export function linkName(linkId: string): string {
    const [from, to] = SP_MAP.link(linkId).ends
    return `${cityName(from)}–${cityName(to)}`
}

export function railroadShortName(railroadId: RailroadId): string {
    return railroadDefinition(railroadId).shortName
}
