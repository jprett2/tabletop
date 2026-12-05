<script lang="ts">
    import { untrack } from 'svelte'
    import type { Attachment } from 'svelte/attachments'
    import {
        DefaultTableLayout,
        DefaultTabs,
        GameChat,
        HistoryControls,
        CustomFont,
        ScalingWrapper,
        visualClientRect,
        type GameSession
    } from '@tabletop/frontend-components'
    import { assert } from '@tabletop/common'
    import type {
        GulfMobileOhioGameState,
        HydratedGulfMobileOhioGameState
    } from '@tabletop/gulf-mobile-ohio'
    import { GulfMobileOhioGameSession } from '$lib/model/session.svelte.js'
    import { setGameSession } from '$lib/model/sessionContext.svelte.js'
    import { BOARD_FRAME_KEY } from '$lib/animators/motion.svelte.js'
    import { FontFaces } from '$lib/fonts/fonts.js'
    import ActionArea from './ActionArea.svelte'
    import Board from './Board.svelte'
    import Header from './Header.svelte'
    import History from './History.svelte'
    import MotionLayer from './MotionLayer.svelte'
    import PlayersPanel from './PlayersPanel.svelte'
    import RailroadCards from './RailroadCards.svelte'
    import StatusBlock from './StatusBlock.svelte'
    import StatusLine from './StatusLine.svelte'
    import { TableLayout } from '$lib/utils/phoneLayout.svelte.js'
    import {
        BOARD_VIEW,
        COVER_BELOW_SCALE,
        PickZoom,
        pickFocus,
        picksInView,
        restingFocus,
        restingShown,
        type BoardRect,
        type ViewSize
    } from '$lib/utils/pickFocus.js'

    let {
        gameSession
    }: { gameSession: GameSession<GulfMobileOhioGameState, HydratedGulfMobileOhioGameState> } =
        $props()
    const session = untrack(() => {
        assert(
            gameSession instanceof GulfMobileOhioGameSession,
            'Gulf, Mobile & Ohio needs its own session'
        )
        return gameSession
    })
    setGameSession(session)

    let wrapper = $state<ScalingWrapper>()

    // Which panes show, by the window's width only.
    const layout = new TableLayout()

    // The strip kept clear for the zoom controls at the top of a desktop frame.
    function insetOf(): number {
        return layout.phone ? 0 : BOARD_VIEW.insetTop
    }

    // The part of the frame the map shows.
    function viewOf(frame: HTMLElement): ViewSize {
        return { width: frame.clientWidth, height: frame.clientHeight - insetOf() }
    }

    // The part of the board the frame shows now, in map units, read from where the map is drawn:
    // measured as drawn, since the board sits in the wrapper's CSS zoom, which older Safari leaves
    // out of getBoundingClientRect.
    function shownOf(frame: HTMLElement): BoardRect | undefined {
        const svg = frame.querySelector('svg.board')
        const board = svg ? visualClientRect(svg) : undefined
        if (!board || board.width === 0) {
            return undefined
        }
        const view = visualClientRect(frame)
        const scale = board.width / session.geometry.width
        return {
            x: (view.left - board.left) / scale,
            y: (view.top + insetOf() - board.top) / scale,
            width: view.width / scale,
            height: (view.height - insetOf()) / scale
        }
    }

    const pickZoom = new PickZoom()
    let restoreView: (() => void) | undefined

    // Whether the map rests where the wrapper lays it out; a zoom to picks or a pan or zoom by
    // hand moves it off, and a return to the rest puts it back.
    let resting = true

    function movedByHand() {
        resting = false
        pickZoom.moveByHand()
    }

    function prefersReducedMotion(): boolean {
        return window.matchMedia('(prefers-reduced-motion: reduce)').matches
    }

    // Puts the map at its rest: the whole map fitted on a desktop frame, and on a phone the board's
    // centre at the resting floor (pickFocus.ts has the rule). With reduced motion it jumps.
    function rest(view: ScalingWrapper, frame: HTMLElement, glide: boolean) {
        const animate = glide && !prefersReducedMotion()
        const focus = restingFocus(session.geometry, viewOf(frame))
        if (focus) {
            view.focusRect(focus.rect, { maxScale: focus.maxScale, padding: 0, animate })
        } else {
            view.fitToContent({ animate })
        }
        resting = true
    }

    function rememberView(view: ScalingWrapper, frame: HTMLElement): () => void {
        if (!resting) {
            return view.captureView()
        }
        return () => rest(view, frame, true)
    }

    // While the map rests, a frame of a new size rests it again, from the first size measured on:
    // a phone's rest is a focus, which the wrapper would otherwise keep at any size.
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
            if (resting) {
                rest(view, frame, false)
            }
        })
        observer.observe(frame)
        return () => observer.disconnect()
    }

    // The map follows a step's picks (a build's hexes, a charter's home cities): it zooms to the
    // first ones, keeps later ones in view, stops following after a manual pan or zoom, and returns
    // to the view from before the first zoom when the step ends (pickFocus.ts has the rule).
    const followPicks: Attachment<HTMLElement> = (frame) => {
        const step = session.pickStep
        const picks = session.picks.map((pick) => pick.hexId)
        const view = wrapper
        if (!view) {
            return
        }
        untrack(() => {
            const move = pickZoom.follow({ step, picks })
            if (!move) {
                return
            }
            if (move.kind === 'restore') {
                restoreView?.()
                restoreView = undefined
                return
            }
            const geometry = session.geometry
            const size = viewOf(frame)
            const shown = resting ? restingShown(geometry, size) : shownOf(frame)
            if (!shown || size.width <= 0 || size.height <= 0) {
                return
            }
            if (move.kind === 'fit' && move.remember) {
                restoreView = rememberView(view, frame)
            }
            if (move.kind === 'keep-in-view' && picksInView(geometry, move.picks, shown)) {
                return
            }
            const focus = pickFocus(geometry, move.picks, size, shown)
            if (focus) {
                view.focusRect(focus.rect, { maxScale: focus.maxScale, padding: 0 })
                resting = false
            }
        })
    }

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
        observer.observe(dialog, { attributes: true, attributeFilter: ['role', 'open'] })
        read()
        return () => observer.disconnect()
    }
</script>

{#snippet turnControls()}
    <!-- The turn header, then the action box at full width: one band and one row. -->
    <Header />
    <div class="action-area">
        <ActionArea />
    </div>
{/snippet}

<!-- The map's own face, self-hosted; every other word keeps the platform's. -->
{#each FontFaces as face (face.url)}
    <CustomFont
        fontFamily={face.family}
        url={face.url}
        format="woff2"
        fontWeight={face.weight}
        fontStyle={face.style}
    />
{/each}

<div class="gmo-table" data-testid="gulf-mobile-ohio-table">
    <!-- The right pane holds the railroad cards from 1600 px, and on a phone the status block and
         the cards. On a phone each side pane peeks 5 vw beside the game column, which keeps
         90 vw, and one swipe turns one column. -->
    <DefaultTableLayout
        showEndSidebar={layout.railroadsInPane}
        phoneColumns={{ sidePeekVw: 5, paged: true, sideWidth: '90dvw' }}
    >
        {#snippet endContent()}
            <div class="end-pane">
                {#if layout.statusInPane}
                    <StatusBlock />
                {/if}
                <RailroadCards pane />
            </div>
        {/snippet}
        {#snippet sideContent()}
            <div class="max-sm:hidden">
                <HistoryControls />
            </div>
            <!-- The tabs and chat in the title's ink on its panels, so every word reads. -->
            <DefaultTabs
                playersTitle="Players"
                activeTabClass="py-1 px-3 bg-[var(--gmo-ink)] border border-transparent rounded-[8px] text-[var(--gmo-panel)] font-semibold"
                inactiveTabClass="text-[var(--gmo-ink)] py-1 px-3 rounded-[8px] border border-transparent hover:border-[var(--gmo-line)] font-semibold"
            >
                {#snippet playersPanel()}
                    <PlayersPanel />
                {/snippet}
                {#snippet history()}
                    <History />
                {/snippet}
                {#snippet chat()}
                    <GameChat
                        timeColor="text-[var(--gmo-muted)]"
                        messageTextColor="text-[var(--gmo-ink)]"
                        composerTextColor="text-[var(--gmo-ink)]"
                        messageHoverColor="hover:bg-[var(--gmo-hover-tint)]"
                        bgColor="bg-[var(--gmo-panel)]"
                        inputBgColor="bg-[var(--gmo-panel)]"
                        inputBorderColor="border-[var(--gmo-line)]"
                        borderColor="border-[var(--gmo-line)]"
                    />
                {/snippet}
            </DefaultTabs>
        {/snippet}
        {#snippet gameContent()}
            <div class="column">
                <div class="controls">
                    {@render turnControls()}
                </div>
                <div class="body">
                    <div class="main">
                        <div
                            class="board-frame"
                            {@attach followPicks}
                            {@attach restOnResize}
                            {@attach session.motion.target(BOARD_FRAME_KEY)}
                        >
                            <ScalingWrapper
                                bind:this={wrapper}
                                justify="center"
                                controls={layout.phone ? 'bottom-left' : 'top-left'}
                                insetTop={layout.phone ? 0 : BOARD_VIEW.insetTop}
                                maxScale={BOARD_VIEW.maxScale}
                                maxFitScale={BOARD_VIEW.maxFitScale}
                                coverBelowScale={COVER_BELOW_SCALE}
                                renderAtViewScale
                                expandable
                                onManualViewChange={movedByHand}
                            >
                                <Board />
                                {#snippet toolbar()}
                                    <div {@attach watchExpansion}>
                                        {#if expanded}
                                            <div class="full-screen-controls">
                                                {@render turnControls()}
                                            </div>
                                        {/if}
                                    </div>
                                {/snippet}
                            </ScalingWrapper>
                        </div>
                        {#if layout.statusInPane}
                            <StatusLine />
                        {:else}
                            <div class="side">
                                <StatusBlock />
                            </div>
                        {/if}
                    </div>
                    {#if !layout.railroadsInPane}
                        <div class="cards-row">
                            <RailroadCards />
                        </div>
                    {/if}
                </div>
            </div>
        {/snippet}
    </DefaultTableLayout>
    <MotionLayer />
</div>

<style>
    .gmo-table {
        height: 100%;
        background: var(--gmo-table);
        color: var(--gmo-ink);
        font-family: var(--gmo-font-ui);
    }

    .column {
        container-type: inline-size;
        display: flex;
        flex-direction: column;
        height: 100%;
        min-height: 0;
        padding: 0 8px 6px;
    }

    .controls {
        flex: none;
    }

    .action-area {
        overflow: hidden;
        border: 1.5px solid var(--gmo-ink);
        border-radius: 10px;
        background: var(--gmo-panel);
    }

    /* In full screen the turn controls sit above the map. */
    .full-screen-controls {
        padding: 0 8px;
        background: var(--gmo-table);
    }

    /* Under the controls: the map and the status block, then the railroad cards. */
    .body {
        display: flex;
        flex: 1;
        flex-direction: column;
        min-height: 0;
    }

    /* The map takes the height the railroad cards under it leave. */
    .main {
        display: flex;
        flex: 1;
        gap: 10px;
        min-height: 0;
        margin-top: 6px;
    }

    /* The status block's column beside the map. */
    .side {
        flex: none;
        width: 214px;
        min-height: 0;
        overflow-y: auto;
    }

    .cards-row {
        flex: none;
        margin-top: 6px;
    }

    /* The right pane scrolls on its own: on a phone the status block, then the cards. */
    .end-pane {
        display: flex;
        flex-direction: column;
        gap: 8px;
        height: 100%;
        min-height: 0;
        overflow-y: auto;
    }

    /* A plain clipped area with rounded corners; the ground fills it to its edges. */
    .board-frame {
        position: relative;
        flex: 1;
        min-width: 0;
        min-height: 0;
        overflow: hidden;
        border-radius: var(--gmo-radius);
        background: var(--gmo-ground);
    }

    /* A narrow game column (the sidebar beside it, at 640 to about 1060 px) stacks and scrolls as a
       phone's does: the map's frame at a fixed height, the status block, then the railroad cards,
       each at the column's full width. */
    @container (width < 45rem) {
        .body {
            overflow-y: auto;
        }

        .main {
            flex: none;
            flex-direction: column;
            gap: 8px;
        }

        .board-frame {
            flex: none;
            height: 480px;
        }

        .side {
            width: auto;
            overflow: visible;
        }
    }

    /* On a phone the column scrolls: the action box, the map at a fixed height, then the status
       line; the status block and the cards are in the right pane. */
    @media (width < 40rem) {
        .column {
            overflow-y: auto;
            padding: 0 6px 8px;
        }

        .body {
            flex: none;
            overflow: visible;
        }

        .main {
            flex: none;
            flex-direction: column;
            gap: 6px;
            margin-top: 6px;
        }

        .board-frame {
            flex: none;
            height: 572px;
        }
    }
</style>
