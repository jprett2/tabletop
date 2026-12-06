<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { ACTION_LABEL, PANEL } from '$lib/utils/wording.js'
    import SeatChip from './SeatChip.svelte'

    // A phone's one line under the map: the build limit, then each action with the chips of the
    // players whose marker is on it.
    const gameSession = getGameSession()
</script>

<div class="strip" data-phone-strip>
    <span class="limit">{PANEL.limitShort} <b>{gameSession.gameState.buildLimit}</b></span>
    {#each gameSession.actionRows as row (row.space)}
        <span class="space" data-strip-space={row.space}>
            <span class="label">{ACTION_LABEL[row.space]}</span>
            {#each row.playerIds as playerId (playerId)}
                <SeatChip {playerId} size={15} />
            {/each}
        </span>
    {/each}
</div>

<style>
    .strip {
        display: flex;
        flex: none;
        align-items: center;
        gap: 9px;
        height: 32px;
        margin-top: 6px;
        padding: 0 8px;
        overflow: hidden;
        border: 1px solid var(--br-line);
        border-radius: var(--br-radius);
        background: var(--br-panel);
        color: var(--br-ink);
        font-size: 12px;
        white-space: nowrap;
    }

    .limit {
        flex: none;
    }

    .space {
        display: inline-flex;
        flex: none;
        align-items: center;
        gap: 2px;
    }

    .label {
        margin-right: 1px;
        color: var(--br-muted);
    }
</style>
