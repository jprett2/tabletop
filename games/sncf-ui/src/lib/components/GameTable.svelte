<script lang="ts">
    import { untrack } from 'svelte'
    import { MediaQuery } from 'svelte/reactivity'
    import {
        DefaultTableLayout,
        DefaultTabs,
        GameChat,
        HistoryControls,
        ScalingWrapper,
        type GameSession
    } from '@tabletop/frontend-components'
    import { assert } from '@tabletop/common'
    import type { HydratedSncfGameState, SncfProjectedState } from '@tabletop/sncf'
    import { SncfGameSession } from '$lib/model/session.svelte.js'
    import { setGameSession } from '$lib/model/sessionContext.svelte.js'
    import ActionArea from './ActionArea.svelte'
    import Board from './Board.svelte'
    import Header from './Header.svelte'
    import History from './History.svelte'
    import PlayersPanel from './PlayersPanel.svelte'
    import StatusBlock from './StatusBlock.svelte'
    import { railroadsPane } from '$lib/utils/tableLayout.svelte.js'

    let { gameSession }: { gameSession: GameSession<SncfProjectedState, HydratedSncfGameState> } =
        $props()
    const session = untrack(() => {
        assert(gameSession instanceof SncfGameSession, 'SNCF needs its own session')
        return gameSession
    })
    setGameSession(session)

    // The zoom and full-screen controls sit at the map's top left, and at its foot on a phone.
    const phone = new MediaQuery('(width < 40rem)')
</script>

<div class="sn-table" data-testid="sncf-table">
    <!-- On a phone the railroads' pane peeks in beside the game column like the sidebar, each 5 vw,
         so the game column keeps 90 vw, and one swipe turns one column. -->
    <DefaultTableLayout
        showEndSidebar={railroadsPane.current}
        phoneColumns={{ sidePeekVw: 5, paged: true, sideWidth: '90dvw' }}
    >
        {#snippet endContent()}
            <div class="end-pane"></div>
        {/snippet}
        {#snippet mobileControlsContent()}
            <HistoryControls
                enabledColor="text-[var(--sn-ink)]"
                disabledColor="text-[var(--sn-disabled)]"
                borderClass="border-[var(--sn-ink)] border-b-2"
            />
        {/snippet}
        {#snippet sideContent()}
            <div class="max-sm:hidden">
                <HistoryControls
                    enabledColor="text-[var(--sn-ink)]"
                    disabledColor="text-[var(--sn-disabled)]"
                    borderClass="rounded-[8px] border-2 border-[var(--sn-ink)]"
                />
            </div>
            <DefaultTabs
                playersTitle="Players"
                activeTabClass="py-1 px-3 bg-[var(--sn-ink)] border border-transparent rounded-[8px] text-[var(--sn-panel)] font-semibold"
                inactiveTabClass="text-[var(--sn-ink)] py-1 px-3 rounded-[8px] border border-transparent hover:border-[var(--sn-line)] font-semibold"
            >
                {#snippet playersPanel()}
                    <PlayersPanel />
                {/snippet}
                {#snippet history()}
                    <History />
                {/snippet}
                {#snippet chat()}
                    <GameChat
                        timeColor="text-[var(--sn-muted)]"
                        messageTextColor="text-[var(--sn-ink)]"
                        composerTextColor="text-[var(--sn-ink)]"
                        messageHoverColor="hover:bg-[var(--sn-hover-tint)]"
                        bgColor="bg-[var(--sn-panel)]"
                        inputBgColor="bg-[var(--sn-panel)]"
                        inputBorderColor="border-[var(--sn-line)]"
                        borderColor="border-[var(--sn-line)]"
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
                    <div class="map-column">
                        <div class="board-frame">
                            <ScalingWrapper
                                justify="center"
                                controls={phone.current ? 'bottom-left' : 'top-left'}
                            >
                                <Board />
                            </ScalingWrapper>
                        </div>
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
    .sn-table {
        height: 100%;
        background: var(--sn-table);
        color: var(--sn-ink);
        font-family: var(--sn-font-ui);
    }

    .column {
        container-type: inline-size;
        display: flex;
        flex-direction: column;
        height: 100%;
        min-height: 0;
        padding: 0 14px 12px;
    }

    /* One band and one row, the column's full width. */
    .action-area {
        overflow: hidden;
        border: 1.5px solid var(--sn-ink);
        border-radius: 10px;
        background: var(--sn-panel);
    }

    /* The map takes the height left; the status block and the railroads sit beside it. */
    .main {
        display: grid;
        flex: 1;
        grid-template-columns: minmax(0, 1fr) 290px;
        gap: 12px;
        min-height: 0;
        margin-top: 10px;
    }

    /* The map's frame takes the height the points track under it leaves. */
    .map-column {
        display: flex;
        flex-direction: column;
        gap: 6px;
        min-width: 0;
        min-height: 0;
    }

    .end-pane {
        display: flex;
        flex-direction: column;
        gap: 8px;
        height: 100%;
        min-height: 0;
        padding: 8px 6px;
    }

    /* A plain clipped area with rounded corners; the ground fills it to its edges. */
    .board-frame {
        position: relative;
        flex: 1;
        min-width: 0;
        min-height: 0;
        overflow: hidden;
        border-radius: var(--sn-radius);
        background: var(--sn-ground);
    }

    .side {
        display: flex;
        flex-direction: column;
        gap: 8px;
        min-height: 0;
        overflow-y: auto;
    }

    /* A narrow game column (the sidebar beside it at about 640 to 1000 px) stacks and scrolls as a
       phone's does: the map's frame at a fixed height, the points track, then the side blocks at
       the column's full width. */
    @container (width < 45rem) {
        .main {
            display: flex;
            flex-direction: column;
            gap: 8px;
            overflow-y: auto;
        }

        .map-column {
            flex: none;
        }

        .board-frame {
            flex: none;
            height: 430px;
        }

        .side {
            flex: none;
            overflow: visible;
        }
    }

    /* On a phone the column stacks and scrolls: the action box, the map at a fixed height, the
       status line; the railroads and the points track are a swipe to the end. */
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
            overflow: visible;
        }

        .map-column {
            gap: 6px;
        }

        .board-frame {
            flex: none;
            height: 430px;
        }
    }
</style>
