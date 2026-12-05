<script lang="ts">
    import { untrack } from 'svelte'
    import {
        DefaultTableLayout,
        DefaultTabs,
        GameChat,
        HistoryControls,
        ScalingWrapper,
        type GameSession
    } from '@tabletop/frontend-components'
    import { assert } from '@tabletop/common'
    import type { HydratedSpGameState, SpGameState } from '@tabletop/southern-pacific'
    import { SpGameSession } from '$lib/model/session.svelte.js'
    import { setGameSession } from '$lib/model/sessionContext.svelte.js'
    import { wideTable } from '$lib/utils/tableLayout.svelte.js'
    import ActionArea from './ActionArea.svelte'
    import Board from './Board.svelte'
    import Header from './Header.svelte'
    import PlayersPanel from './PlayersPanel.svelte'

    let { gameSession }: { gameSession: GameSession<SpGameState, HydratedSpGameState> } = $props()
    const session = untrack(() => {
        assert(gameSession instanceof SpGameSession, 'Southern Pacific needs its own session')
        return gameSession
    })
    setGameSession(session)
</script>

<div class="sp-table" data-testid="sp-table">
    <!-- On a phone the railroads' pane peeks in beside the game column like the sidebar: each
         peeks 5 vw, so the game column keeps 90 vw, and one swipe turns one page. -->
    <DefaultTableLayout
        showEndSidebar={!wideTable.current}
        phoneColumns={{ sidePeekVw: 5, paged: true, sideWidth: '90dvw' }}
    >
        {#snippet mobileControlsContent()}
            <HistoryControls
                enabledColor="text-[var(--sp-ink)]"
                disabledColor="text-[var(--sp-muted)]"
                borderClass="border-[var(--sp-ink)] border-b-2"
            />
        {/snippet}
        {#snippet sideContent()}
            <div class="max-sm:hidden">
                <HistoryControls
                    enabledColor="text-[var(--sp-ink)]"
                    disabledColor="text-[var(--sp-muted)]"
                    borderClass="rounded-[8px] border-2 border-[var(--sp-ink)]"
                />
            </div>
            <DefaultTabs
                playersTitle="Players"
                activeTabClass="py-1 px-3 bg-[var(--sp-ink)] border border-transparent rounded-[8px] text-[var(--sp-panel)] font-semibold"
                inactiveTabClass="text-[var(--sp-ink)] py-1 px-3 rounded-[8px] border border-transparent hover:border-[var(--sp-line)] font-semibold"
            >
                {#snippet playersPanel()}
                    <PlayersPanel />
                {/snippet}
                {#snippet chat()}
                    <GameChat
                        timeColor="text-[var(--sp-muted)]"
                        messageTextColor="text-[var(--sp-ink)]"
                        composerTextColor="text-[var(--sp-ink)]"
                        messageHoverColor="hover:bg-[var(--sp-hairline)]"
                        bgColor="bg-[var(--sp-panel)]"
                        inputBgColor="bg-[var(--sp-panel)]"
                        inputBorderColor="border-[var(--sp-line)]"
                        borderColor="border-[var(--sp-line)]"
                    />
                {/snippet}
            </DefaultTabs>
        {/snippet}
        {#snippet endContent()}
            <div class="railroads-pane"></div>
        {/snippet}
        {#snippet gameContent()}
            <div class="table-column">
                <Header />
                <div class="action-box">
                    <ActionArea />
                </div>
                <div class="play">
                    <div class="board-frame">
                        <ScalingWrapper justify="center" controls="top-left" expandable>
                            <Board />
                        </ScalingWrapper>
                    </div>
                    {#if wideTable.current}
                        <aside class="railroad-column" aria-label="Railroads"></aside>
                    {/if}
                </div>
            </div>
        {/snippet}
    </DefaultTableLayout>
</div>

<style>
    .sp-table {
        background-color: var(--sp-table);
        color: var(--sp-ink);
        font-family: var(--sp-font-ui);
    }

    .table-column {
        display: flex;
        flex-direction: column;
        height: 100%;
        min-height: 0;
        padding: 0 6px 8px;
    }

    /* The full-width action box: one band and one row, the same height at every step. */
    .action-box {
        flex: none;
        height: 112px;
    }

    .play {
        display: flex;
        flex: 1;
        gap: 12px;
        min-width: 0;
        min-height: 0;
        margin-top: 10px;
    }

    /* The map's frame: a plain clipped area with rounded corners, no line round it. */
    .board-frame {
        position: relative;
        flex: 1 1 auto;
        min-width: 0;
        overflow: hidden;
        border-radius: 8px;
        background: var(--sp-land);
    }

    .railroad-column {
        display: flex;
        flex: none;
        flex-direction: column;
        gap: 7px;
        width: 260px;
        min-height: 0;
        overflow-y: auto;
    }

    .railroads-pane {
        flex: 1 1 auto;
        min-height: 0;
        overflow-y: auto;
    }

    @media (max-width: 639px) {
        .table-column {
            padding: 0 0 8px;
        }

        .action-box {
            height: auto;
            margin: 0 6px;
        }

        .play {
            flex: none;
            flex-direction: column;
            gap: 0;
            margin-top: 6px;
        }

        .board-frame {
            flex: none;
            height: 540px;
            margin: 0 6px;
        }
    }
</style>
