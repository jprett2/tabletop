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
    import type {
        HydratedTexasPacificGameState,
        TexasPacificGameState
    } from '@tabletop/texas-pacific'
    import { TexasPacificGameSession } from '$lib/model/session.svelte'
    import { setGameSession } from '$lib/model/sessionContext.svelte'
    import { railroadsPane } from '$lib/utils/tableLayout.svelte.js'
    import ActionArea from './ActionArea.svelte'
    import Board from './Board.svelte'
    import Header from './Header.svelte'
    import History from './History.svelte'
    import PlayersPanel from './PlayersPanel.svelte'

    let {
        gameSession
    }: { gameSession: GameSession<TexasPacificGameState, HydratedTexasPacificGameState> } = $props()
    const session = untrack(() => {
        assert(
            gameSession instanceof TexasPacificGameSession,
            'Texas & Pacific needs its own session'
        )
        return gameSession
    })
    setGameSession(session)
</script>

<div class="tp-table" data-testid="tp-table">
    <DefaultTableLayout
        showEndSidebar={railroadsPane.current}
        phoneColumns={{ sidePeekVw: 5, paged: true, sideWidth: '90dvw' }}
    >
        {#snippet mobileControlsContent()}
            <HistoryControls
                enabledColor="text-[var(--tp-ink)]"
                disabledColor="text-[var(--tp-disabled)]"
                borderClass="border-[var(--tp-ink)] border-b-2"
            />
        {/snippet}
        {#snippet sideContent()}
            <div class="max-sm:hidden">
                <HistoryControls
                    enabledColor="text-[var(--tp-ink)]"
                    disabledColor="text-[var(--tp-disabled)]"
                    borderClass="rounded-[8px] border-2 border-[var(--tp-ink)]"
                />
            </div>
            <DefaultTabs
                playersTitle="Players"
                activeTabClass="py-1 px-3 bg-[var(--tp-ink)] border border-transparent rounded-[8px] text-[var(--tp-panel)] font-semibold"
                inactiveTabClass="text-[var(--tp-ink)] py-1 px-3 rounded-[8px] border border-transparent hover:border-[var(--tp-line)] font-semibold"
            >
                {#snippet playersPanel()}
                    <PlayersPanel />
                {/snippet}
                {#snippet history()}
                    <History />
                {/snippet}
                {#snippet chat()}
                    <GameChat
                        timeColor="text-[var(--tp-muted)]"
                        messageTextColor="text-[var(--tp-ink)]"
                        composerTextColor="text-[var(--tp-ink)]"
                        messageHoverColor="hover:bg-[var(--tp-hover-tint)]"
                        bgColor="bg-[var(--tp-panel)]"
                        inputBgColor="bg-[var(--tp-panel)]"
                        inputBorderColor="border-[var(--tp-line)]"
                        borderColor="border-[var(--tp-line)]"
                    />
                {/snippet}
            </DefaultTabs>
        {/snippet}
        {#snippet gameContent()}
            <div class="table-column">
                <div class="shrink-0">
                    <Header />
                </div>
                <div class="play">
                    <div class="action-area" data-testid="action-area">
                        <ActionArea />
                    </div>
                    <div class="board-frame" data-testid="board-frame">
                        <ScalingWrapper
                            justify="center"
                            controls="top-left"
                            renderAtViewScale
                            expandable
                        >
                            <Board />
                        </ScalingWrapper>
                    </div>
                </div>
            </div>
        {/snippet}
    </DefaultTableLayout>
</div>

<style>
    .tp-table {
        background-color: var(--tp-table);
        color: var(--tp-ink);
    }

    .table-column {
        display: flex;
        flex-direction: column;
        height: 100%;
        min-height: 0;
    }

    .play {
        container-type: inline-size;
        display: flex;
        flex: 1;
        flex-direction: column;
        min-width: 0;
        min-height: 0;
        overflow-y: auto;
        padding-bottom: 8px;
    }

    /* One band and one row, full width, in line with the map's frame. */
    .action-area {
        flex-shrink: 0;
        overflow: hidden;
        margin: 0 8px;
        border: 1.5px solid var(--tp-ink);
        border-radius: var(--tp-radius);
        background: var(--tp-panel);
    }

    /* The map's frame: a plain clipped area with rounded corners, no line or ring round it; the
       ground fills it to its edges. It takes the height left. */
    .board-frame {
        position: relative;
        flex: 1 1 auto;
        min-height: 320px;
        margin: 8px 8px 0;
        overflow: hidden;
        border-radius: var(--tp-radius);
        background: var(--tp-ground);
    }

    @media (max-width: 639px) {
        .action-area {
            margin: 0 6px;
        }

        /* A fixed height from the platform's own layout: the screen less the app shell, the
           table's top padding, the history strip and room for the header and the action box. */
        .board-frame {
            flex: 0 0 auto;
            height: max(
                50dvh,
                calc(100dvh - var(--app-shell-height, 0px) - var(--table-top-padding, 0px) - 204px)
            );
            min-height: 0;
            margin: 6px 6px 0;
        }
    }
</style>
