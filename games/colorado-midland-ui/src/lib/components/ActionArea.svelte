<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import ActionPanel from './ActionPanel.svelte'
    import GameEndPanel from './GameEndPanel.svelte'
    import WaitingView from './WaitingView.svelte'

    const gameSession = getGameSession()

    const acting = $derived(
        gameSession.choosingFirstRailroad ||
            gameSession.placingClaim ||
            gameSession.choosingAction ||
            gameSession.building
    )
</script>

<!-- In History View the band says what the action on show did. -->
{#if gameSession.isViewingHistory}
    <div class="band">
        History{#if gameSession.shownActionLine}<span class="shown">
                · {gameSession.shownActionLine}</span
            >{/if}
    </div>
{:else if gameSession.gameState.result !== undefined || gameSession.gameCall !== undefined}
    <GameEndPanel />
{:else if acting}
    <ActionPanel />
{:else}
    <WaitingView />
{/if}

<style>
    .band {
        min-height: 36px;
        padding: 7px 12px;
        background: var(--cm-band);
        color: var(--cm-on-band);
        font-size: 16px;
        font-weight: 700;
    }

    .shown {
        font-weight: 500;
    }
</style>
