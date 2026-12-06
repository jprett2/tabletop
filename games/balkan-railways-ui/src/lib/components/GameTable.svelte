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
        visualClientRect,
        type GameSession
    } from '@tabletop/frontend-components'
    import { assert } from '@tabletop/common'
    import type {
        BalkanRailwaysGameState,
        HydratedBalkanRailwaysGameState
    } from '@tabletop/balkan-railways'
    import { FontFaces } from '$lib/fonts/fonts.js'
    import { BalkanRailwaysGameSession } from '$lib/model/session.svelte.js'
    import { setGameSession } from '$lib/model/sessionContext.svelte.js'
    import { BOARD_WIDTH, type BoardRect } from '$lib/utils/boardGeometry.js'
    import {
        BOARD_VIEW,
        FloorFollow,
        groundReach,
        hexesInView,
        restingFocus,
        type ViewSize
    } from '$lib/utils/viewFocus.js'
    import ActionArea from './ActionArea.svelte'
    import Board from './Board.svelte'
    import BoardLookButton from './BoardLookButton.svelte'
    import BusinessInterests from './BusinessInterests.svelte'
    import Header from './Header.svelte'
    import MarginPanelCard from './MarginPanelCard.svelte'
    import History from './History.svelte'
    import MotionLayer from './MotionLayer.svelte'
    import PlayersPanel from './PlayersPanel.svelte'
    import RouteChooser from './RouteChooser.svelte'
    import StatusBlock from './StatusBlock.svelte'

    let {
        gameSession
    }: { gameSession: GameSession<BalkanRailwaysGameState, HydratedBalkanRailwaysGameState> } =
        $props()
    const session = untrack(() => {
        assert(
            gameSession instanceof BalkanRailwaysGameSession,
            'Balkan Railways needs its own session'
        )
        return gameSession
    })
    setGameSession(session)

    // The zoom and full-screen controls sit at the map's top left, and at its foot on a phone.
    const phone = new MediaQuery('(width < 40rem)')

    // The cards sit under the map, and move to the platform's right pane from 100rem and on a
    // phone, where the pane is a swipe away. Decided by the window's width alone.
    const wide = new MediaQuery('(width >= 100rem)')
    const pane = $derived(phone.current || wide.current)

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

    // The part of the board the frame shows now, in map units, measured as drawn: the board sits
    // in the wrapper's CSS zoom, which older Safari leaves out of getBoundingClientRect.
    function shownOf(frame: HTMLElement): BoardRect | undefined {
        const svg = frame.querySelector('svg.board')
        const board = svg ? visualClientRect(svg) : undefined
        if (!board || board.width === 0) {
            return undefined
        }
        const view = frame.getBoundingClientRect()
        const scale = board.width / BOARD_WIDTH
        return {
            x: (view.left - board.left) / scale,
            y: (view.top - board.top) / scale,
            width: view.width / scale,
            height: view.height / scale
        }
    }

    // A desktop frame rests at the wrapper's whole-board fit. A frame too small for that (a phone)
    // rests with the board's full height in it at no less than 37 px a hex, centred on the
    // player's railways or the picks nearest them, and pans.
    function rest(view: ScalingWrapper, frame: HTMLElement) {
        const focus = restingFocus(viewOf(frame), {
            picks: session.pickHexes,
            railways: session.myRailwayHexes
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

    // A floor view rests when a turn opens and keeps later picks in view; a pan or zoom by hand
    // stops it until the next turn. A desktop frame never moves by itself.
    const followTurn: Attachment<HTMLElement> = (frame) => {
        const turn = session.turnKey
        const picks = session.pickHexes
        const view = wrapper
        if (!view) {
            return
        }
        untrack(() => {
            const move = follow.follow({ turn, picks })
            const shown = shownOf(frame)
            if (move === 'rest' || (move === 'keep' && shown && !hexesInView(picks, shown))) {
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

<div class="br-table" data-testid="balkan-railways-table">
    <MotionLayer />
    <DefaultTableLayout
        showEndSidebar={pane}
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
                {#if phone.current}
                    <MarginPanelCard />
                {/if}
                <BusinessInterests pane />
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
                        <Board {reach} marginPanel={!phone.current} awards={!phone.current} />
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
                            <RouteChooser />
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
                {#if phone.current}
                    <StatusBlock />
                {:else if !pane}
                    <div class="under">
                        <BusinessInterests />
                    </div>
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

    /* The cards under the map take their rows' height; the map keeps the rest. */
    .under {
        flex: none;
        margin-top: 8px;
    }

    /* The right pane: the cards in two columns, scrolling when taller than the screen. */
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

    /* A plain clipped area with rounded corners; the map takes the height left. */
    .board-frame {
        position: relative;
        flex: 1;
        min-width: 0;
        min-height: 0;
        margin-top: 8px;
        overflow: hidden;
        border-radius: var(--br-radius);
        background: var(--br-ground);
    }

    /* On a phone the column stacks and scrolls: the action box, then the map at a fixed height. */
    @media (width < 40rem) {
        .column {
            overflow-y: auto;
            padding: 0 6px 8px;
        }

        .board-frame {
            flex: none;
            height: 520px;
            margin-top: 6px;
        }
    }
</style>
