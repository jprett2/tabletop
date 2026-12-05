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
        ColoradoMidlandGameState,
        HydratedColoradoMidlandGameState
    } from '@tabletop/colorado-midland'
    import { ColoradoMidlandGameSession } from '$lib/model/session.svelte.js'
    import { setGameSession } from '$lib/model/sessionContext.svelte.js'
    import ActionArea from './ActionArea.svelte'
    import Board from './Board.svelte'
    import Header from './Header.svelte'
    import History from './History.svelte'
    import PlayersPanel from './PlayersPanel.svelte'
    import StatusBlock from './StatusBlock.svelte'

    let {
        gameSession
    }: { gameSession: GameSession<ColoradoMidlandGameState, HydratedColoradoMidlandGameState> } =
        $props()
    const session = untrack(() => {
        assert(
            gameSession instanceof ColoradoMidlandGameSession,
            'Colorado Midland needs its own session'
        )
        return gameSession
    })
    setGameSession(session)
</script>

<div class="cm-table" data-testid="colorado-midland-table">
    <DefaultTableLayout>
        {#snippet mobileControlsContent()}
            <HistoryControls
                enabledColor="text-[var(--cm-ink)]"
                disabledColor="text-[var(--cm-disabled)]"
                borderClass="border-[var(--cm-ink)] border-b-2"
            />
        {/snippet}
        {#snippet sideContent()}
            <div class="max-sm:hidden">
                <HistoryControls
                    enabledColor="text-[var(--cm-ink)]"
                    disabledColor="text-[var(--cm-disabled)]"
                    borderClass="rounded-[8px] border-2 border-[var(--cm-ink)]"
                />
            </div>
            <DefaultTabs
                playersTitle="Players"
                activeTabClass="py-1 px-3 bg-[var(--cm-ink)] border border-transparent rounded-[8px] text-[var(--cm-panel)] font-semibold"
                inactiveTabClass="text-[var(--cm-ink)] py-1 px-3 rounded-[8px] border border-transparent hover:border-[var(--cm-line)] font-semibold"
            >
                {#snippet playersPanel()}
                    <PlayersPanel />
                {/snippet}
                {#snippet history()}
                    <History />
                {/snippet}
                {#snippet chat()}
                    <GameChat
                        timeColor="text-[var(--cm-muted)]"
                        messageTextColor="text-[var(--cm-ink)]"
                        composerTextColor="text-[var(--cm-ink)]"
                        messageHoverColor="hover:bg-[var(--cm-hover-tint)]"
                        bgColor="bg-[var(--cm-panel)]"
                        inputBgColor="bg-[var(--cm-panel)]"
                        inputBorderColor="border-[var(--cm-line)]"
                        borderColor="border-[var(--cm-line)]"
                    />
                {/snippet}
            </DefaultTabs>
        {/snippet}
        {#snippet gameContent()}
            <div class="column">
                <div class="shrink-0">
                    <Header />
                    <div class="action-area">
                        <ActionArea />
                    </div>
                </div>
                <div class="main">
                    <div class="board-frame">
                        <ScalingWrapper justify="center" controls="top-left" expandable>
                            <Board />
                        </ScalingWrapper>
                    </div>
                    <div class="side">
                        <StatusBlock />
                    </div>
                </div>
            </div>
        {/snippet}
    </DefaultTableLayout>
</div>

<style>
    .cm-table {
        height: 100%;
        background: var(--cm-table);
        color: var(--cm-ink);
        font-family: var(--cm-font-ui);
    }

    .column {
        display: flex;
        flex-direction: column;
        height: 100%;
        min-height: 0;
        padding: 0 8px 8px;
    }

    /* One band and one row, the column's full width. */
    .action-area {
        overflow: hidden;
        border: 1.5px solid var(--cm-ink);
        border-radius: 10px;
        background: var(--cm-panel);
    }

    /* The map takes the height left; the status block and the Mine Track sit beside it. */
    .main {
        display: grid;
        flex: 1;
        grid-template-columns: minmax(0, 1fr) 250px;
        gap: 10px;
        min-height: 0;
        margin-top: 8px;
    }

    /* A plain clipped area with rounded corners; the ground fills it to its edges. */
    .board-frame {
        position: relative;
        min-width: 0;
        min-height: 0;
        overflow: hidden;
        border-radius: var(--cm-radius);
        background: var(--cm-ground);
    }

    .side {
        display: flex;
        flex-direction: column;
        gap: 8px;
        min-height: 0;
    }

    /* On a phone the column stacks and scrolls: the action box, the map at a fixed height, the
       status line and the Mine Track. */
    @media (width < 40rem) {
        .column {
            overflow-y: auto;
            padding: 0 6px 8px;
        }

        .main {
            display: flex;
            flex: none;
            flex-direction: column;
            gap: 6px;
            margin-top: 6px;
        }

        .board-frame {
            flex: none;
            height: 430px;
        }
    }
</style>
