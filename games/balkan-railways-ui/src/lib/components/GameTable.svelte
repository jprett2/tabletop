<script lang="ts">
    import { untrack } from 'svelte'
    import {
        ScalingWrapper,
        DefaultSideContent,
        DefaultTableLayout,
        GameSession
    } from '@tabletop/frontend-components'
    import type {
        BalkanRailwaysGameState,
        HydratedBalkanRailwaysGameState
    } from '@tabletop/balkan-railways'
    import PlayersPanel from '$lib/components/PlayersPanel.svelte'
    import Board from '$lib/components/Board.svelte'
    import { BalkanRailwaysGameSession } from '$lib/model/session.svelte'
    import { setGameSession } from '$lib/model/sessionContext.svelte'

    let {
        gameSession
    }: {
        gameSession: GameSession<BalkanRailwaysGameState, HydratedBalkanRailwaysGameState>
    } = $props()

    function ensureBalkanRailwaysGameSession(
        session: GameSession<BalkanRailwaysGameState, HydratedBalkanRailwaysGameState>
    ): BalkanRailwaysGameSession {
        if (session instanceof BalkanRailwaysGameSession) {
            return session
        }
        throw new Error('GameTable expected a BalkanRailwaysGameSession')
    }

    setGameSession(untrack(() => ensureBalkanRailwaysGameSession(gameSession)))
</script>

<div>
    <DefaultTableLayout>
        {#snippet sideContent()}
            <DefaultSideContent>
                {#snippet playersPanel()}
                    <PlayersPanel />
                {/snippet}
            </DefaultSideContent>
        {/snippet}
        {#snippet gameContent()}
            <div class="shrink-0"></div>
            <div class="grow-0 overflow-hidden" style="flex:1;">
                <ScalingWrapper justify="center" controls="bottom-left">
                    <Board />
                </ScalingWrapper>
            </div>
        {/snippet}
    </DefaultTableLayout>
</div>
