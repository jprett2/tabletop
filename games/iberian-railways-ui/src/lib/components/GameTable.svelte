<script lang="ts">
    import { untrack } from 'svelte'
    import type { Attachment } from 'svelte/attachments'
    import { MediaQuery } from 'svelte/reactivity'
    import {
        CustomFont,
        DefaultTableLayout,
        DefaultTabs,
        GameChat,
        HistoryControls,
        ScalingWrapper,
        type GameSession
    } from '@tabletop/frontend-components'
    import { assert } from '@tabletop/common'
    import type {
        IberianRailwaysGameState,
        HydratedIberianRailwaysGameState
    } from '@tabletop/iberian-railways'
    import { FontFaces } from '$lib/fonts/fonts.js'
    import { IberianRailwaysGameSession } from '$lib/model/session.svelte.js'
    import { setGameSession } from '$lib/model/sessionContext.svelte.js'
    import {
        BOARD_VIEW,
        FloorFollow,
        groundReach,
        restingFocus,
        type ViewSize
    } from '$lib/utils/viewFocus.js'
    import ActionArea from './ActionArea.svelte'
    import Board from './Board.svelte'
    import BoardLookButton from './BoardLookButton.svelte'
    import Header from './Header.svelte'
    import History from './History.svelte'
    import MotionLayer from './MotionLayer.svelte'
    import PhoneStrip from './PhoneStrip.svelte'
    import PlayersPanel from './PlayersPanel.svelte'
    import SideColumn from './SideColumn.svelte'

    let {
        gameSession
    }: { gameSession: GameSession<IberianRailwaysGameState, HydratedIberianRailwaysGameState> } =
        $props()
    const session = untrack(() => {
        assert(
            gameSession instanceof IberianRailwaysGameSession,
            'Iberian Railways needs its own session'
        )
        return gameSession
    })
    setGameSession(session)

    // Under 40rem the platform's phone layout applies: the side column moves to the right swipe
    // pane and one strip sits under the map. Decided by the window's width alone.
    const phone = new MediaQuery('(width < 40rem)')
    // Under 64rem, beside the platform's sidebar, the map takes the column's width and the side
    // column sits under it, laid out as the phone's pane.
    const narrow = new MediaQuery('(width < 64rem)')

    // Full screen is the wrapper's dialog becoming modal; the turn controls then come inside it,
    // so every action stays in reach.
    let expanded = $state(false)
    const watchExpansion: Attachment<HTMLElement> = (node) => {
        const dialog = node.closest('dialog')
        if (!dialog) return
        const read = () => {
            expanded = dialog.matches(':modal')
        }
        const observer = new MutationObserver(read)
        observer.observe(dialog, { attributes: true, attributeFilter: ['role'] })
        read()
        return () => observer.disconnect()
    }

    let wrapper = $state<ScalingWrapper>()

    // The wrapper's whole view, as its overlay measures it; it follows a resize and full screen.
    // The ground is drawn only as far as that view can reach.
    let frameWidth = $state(0)
    let frameHeight = $state(0)
    const reach = $derived(
        frameWidth > 0 && frameHeight > 0
            ? groundReach({ width: frameWidth, height: frameHeight })
            : undefined
    )

    function viewOf(frame: HTMLElement): ViewSize {
        return { width: frame.clientWidth, height: frame.clientHeight }
    }

    // The view rests on the picks while there are any, and otherwise at the whole-board fit (or,
    // on a phone, round the player's own track).
    function rest(view: ScalingWrapper, frame: HTMLElement) {
        const focus = restingFocus(viewOf(frame), {
            picks: session.pickHexes,
            railways: session.myRailwayHexes,
            overview: session.gameState.result !== undefined
        })
        if (focus) {
            view.focusRect(focus.rect, { maxScale: focus.maxScale, padding: 0 })
        } else {
            view.fitToContent()
        }
    }

    const follow = new FloorFollow()

    // A frame of a new size rests again.
    const restOnResize: Attachment<HTMLElement> = (frame) => {
        const view = wrapper
        if (!view) {
            return
        }
        let size = ''
        const observer = new ResizeObserver(() => {
            const next = `${frame.clientWidth}x${frame.clientHeight}`
            if (next === size || frame.clientWidth <= 0 || frame.clientHeight <= 0) {
                return
            }
            size = next
            rest(view, frame)
        })
        observer.observe(frame)
        return () => observer.disconnect()
    }

    // The view rests when a turn opens and whenever the picks change; a pan or zoom by hand stops
    // it until the next turn.
    const followTurn: Attachment<HTMLElement> = (frame) => {
        const turn = session.turnKey
        const picks = session.pickHexes
        const view = wrapper
        if (!view) {
            return
        }
        untrack(() => {
            if (follow.follow({ turn, picks }) === 'rest') {
                rest(view, frame)
            }
        })
    }
</script>

{#each FontFaces as face (face.url)}
    <CustomFont
        fontFamily={face.family}
        url={face.url}
        format="woff2"
        fontWeight={face.weight}
        fontStyle={face.style}
    />
{/each}

<div class="br-table" data-testid="iberian-railways-table">
    <MotionLayer />
    <DefaultTableLayout
        showEndSidebar={phone.current}
        phoneColumns={{ sidePeekVw: 5, paged: true, sideWidth: '90dvw' }}
    >
        {#snippet mobileControlsContent()}
            <HistoryControls
                enabledColor="text-[var(--br-ink)]"
                disabledColor="text-[var(--br-disabled)]"
                borderClass="border-[var(--br-ink)] border-b-2"
            />
        {/snippet}
        {#snippet sideContent()}
            <div class="max-sm:hidden">
                <HistoryControls
                    enabledColor="text-[var(--br-ink)]"
                    disabledColor="text-[var(--br-disabled)]"
                    borderClass="rounded-[8px] border-2 border-[var(--br-ink)]"
                />
            </div>
            <DefaultTabs
                playersTitle="Players"
                activeTabClass="py-1 px-3 bg-[var(--br-ink)] border border-transparent rounded-[8px] text-[var(--br-panel)] font-semibold"
                inactiveTabClass="text-[var(--br-ink)] py-1 px-3 rounded-[8px] border border-transparent hover:border-[var(--br-line)] font-semibold"
            >
                {#snippet playersPanel()}
                    <PlayersPanel />
                {/snippet}
                {#snippet history()}
                    <History />
                {/snippet}
                {#snippet chat()}
                    <GameChat
                        timeColor="text-[var(--br-muted)]"
                        messageTextColor="text-[var(--br-ink)]"
                        composerTextColor="text-[var(--br-ink)]"
                        messageHoverColor="hover:bg-[var(--br-hover-tint)]"
                        bgColor="bg-[var(--br-panel)]"
                        inputBgColor="bg-[var(--br-panel)]"
                        inputBorderColor="border-[var(--br-line)]"
                        borderColor="border-[var(--br-line)]"
                    />
                {/snippet}
            </DefaultTabs>
        {/snippet}
        {#snippet endContent()}
            <div class="pane">
                <SideColumn pane />
            </div>
        {/snippet}
        {#snippet gameContent()}
            <div class="column">
                <div class="shrink-0">
                    <Header />
                    <div class="action-area">
                        <ActionArea />
                    </div>
                </div>
                <div class="split">
                    <div class="board-frame" {@attach restOnResize} {@attach followTurn}>
                        <ScalingWrapper
                            bind:this={wrapper}
                            justify="center"
                            controls={phone.current ? 'bottom-left' : 'top-left'}
                            maxScale={BOARD_VIEW.maxScale}
                            renderAtViewScale
                            expandable
                            onManualViewChange={() => follow.moveByHand()}
                        >
                            <Board {reach} />
                            {#snippet overlay()}
                                <div
                                    class="frame-measure"
                                    aria-hidden="true"
                                    bind:clientWidth={frameWidth}
                                    bind:clientHeight={frameHeight}
                                ></div>
                            {/snippet}
                            {#snippet toolbar()}
                                <BoardLookButton {expanded} atFoot={phone.current} />
                                <div {@attach watchExpansion}>
                                    {#if expanded}
                                        <div class="full-screen-controls">
                                            <Header />
                                            <div class="action-area">
                                                <ActionArea />
                                            </div>
                                        </div>
                                    {/if}
                                </div>
                            {/snippet}
                        </ScalingWrapper>
                    </div>
                    {#if !phone.current}
                        <aside class="side">
                            <SideColumn pane={narrow.current} />
                        </aside>
                    {/if}
                </div>
                {#if phone.current}
                    <PhoneStrip />
                {/if}
            </div>
        {/snippet}
    </DefaultTableLayout>
</div>

<style>
    .br-table {
        height: 100%;
        background: var(--br-table);
        color: var(--br-ink);
        font-family: var(--br-font-ui);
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
        border: 1.5px solid var(--br-ink);
        border-radius: 10px;
        background: var(--br-panel);
    }

    /* The map frame takes the height left, the side column 12.25rem beside it. */
    .split {
        display: flex;
        flex: 1;
        gap: 10px;
        min-height: 0;
        margin-top: 10px;
    }

    .side {
        display: flex;
        flex: none;
        flex-direction: column;
        width: 12.25rem;
        min-height: 0;
    }

    /* The right pane: the side column, scrolling when taller than the screen. */
    .pane {
        height: 100%;
        overflow-y: auto;
        padding: 0 0 8px;
    }

    /* The wrapper's view, measured; it shows nothing and takes no pointer. */
    .frame-measure {
        position: absolute;
        inset: 0;
        pointer-events: none;
    }

    /* In full screen the turn controls sit above the map. */
    .full-screen-controls {
        padding: 0 8px 8px;
        background: var(--br-table);
    }

    /* A plain clipped area with rounded corners; the map takes the width left. */
    .board-frame {
        position: relative;
        flex: 1;
        min-width: 0;
        min-height: 0;
        overflow: hidden;
        border-radius: var(--br-radius);
        background: var(--br-ground);
    }

    /* Between the phone and 64rem the column stacks and scrolls: the action box, the map at a
       fixed height from the platform's own layout variables, then the side column. */
    @media (40rem <= width < 64rem) {
        .column {
            overflow-y: auto;
        }

        .split {
            flex: none;
            flex-direction: column;
        }

        .board-frame {
            flex: none;
            height: max(
                20rem,
                calc(100dvh - var(--app-shell-height, 0px) - var(--table-top-padding, 0px) - 190px)
            );
        }

        .side {
            width: auto;
        }
    }

    /* On a phone the column stacks and scrolls: the action box, then the map at a fixed height
       from the platform's own layout variables, then the strip. */
    @media (width < 40rem) {
        .column {
            overflow-y: auto;
            padding: 0 6px 8px;
        }

        .split {
            flex: none;
            margin-top: 6px;
        }

        .board-frame {
            flex: 1;
            height: max(
                20rem,
                calc(100dvh - var(--app-shell-height, 0px) - var(--table-top-padding, 0px) - 214px)
            );
        }
    }
</style>
