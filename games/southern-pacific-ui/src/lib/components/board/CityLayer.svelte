<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { HOME_RAILROADS } from '$lib/utils/boardLayout.js'
    import { CITY_LABELS } from '$lib/utils/mapLabels.js'
    import CityMark from './CityMark.svelte'

    const gameSession = getGameSession()
</script>

<g class="cities" pointer-events="none">
    {#each CITY_LABELS as label (label.cityId)}
        <CityMark
            {label}
            value={gameSession.cityValues.get(label.cityId) ?? 0}
            home={HOME_RAILROADS.get(label.cityId)}
        />
    {/each}
</g>
