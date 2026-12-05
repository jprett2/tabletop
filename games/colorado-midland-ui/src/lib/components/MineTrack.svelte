<script lang="ts">
    import type { RailroadId } from '@tabletop/colorado-midland'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { RAILROAD_STYLE, districtName } from '$lib/utils/style.js'
    import SeatChip from './SeatChip.svelte'
    import ValueBadge from './ValueBadge.svelte'

    const gameSession = getGameSession()

    // The player's own mines, gold-edged and pressable while they choose one to shut down.
    const pickable = $derived(
        gameSession.stagedMine === undefined
            ? new Set(gameSession.ownMines.map((mine) => mine.mineId))
            : new Set<string>()
    )

    function scoreText(value: number | undefined): string {
        return value === undefined || value === 0 ? '–' : `+${value}`
    }

    function railroadNames(railroadIds: readonly RailroadId[]): string {
        return railroadIds.map((railroadId) => RAILROAD_STYLE[railroadId].name).join(', ')
    }
</script>

<!-- The Mine Track: each position with its owner, district and claim name, the railroads now at
     the district, its value and what it would score now. At a round's end the Replacement Order
     tops it, mines that stayed show this round's score, and the mines closed are listed under it. -->
<section class="mine-track" aria-label="Mine Track">
    <div class="title">
        <span>Mine Track</span>
        <span class="now-label">{gameSession.replacementBoxes.length > 0 ? '' : 'scores now'}</span>
    </div>
    {#if gameSession.replacementBoxes.length > 0}
        <div class="order" aria-label="Replacement order">
            <div class="label">Replacement order</div>
            <div class="boxes">
                {#each gameSession.replacementBoxes as box (box.position)}
                    <div class="box" class:done={box.done} class:current={box.current}>
                        <SeatChip playerId={box.playerId} small />
                        <span>{box.done ? '✓' : box.position + 1}</span>
                    </div>
                {/each}
            </div>
        </div>
    {/if}
    <ol class="rows track" style:--rows={Math.ceil(gameSession.mineRows.length / 2)}>
        {#each gameSession.mineRows as row (row.position)}
            {@const filling = gameSession.fillingPosition === row.position}
            <li class="row" class:empty={!row.mine} class:filling>
                <span class="position">{row.position + 1}</span>
                {#if row.mine}
                    {@const mine = row.mine}
                    <SeatChip playerId={mine.playerId} small />
                    {#if pickable.has(mine.mineId)}
                        <button
                            type="button"
                            class="names pick"
                            disabled={!gameSession.canAct}
                            onclick={() => gameSession.chooseMineToShut(mine.mineId)}
                        >
                            <span class="district">{districtName(mine.districtId)}</span>
                            <span class="claim">{row.claimName}</span>
                        </button>
                    {:else}
                        <span class="names">
                            <span class="district">{districtName(mine.districtId)}</span>
                            <span class="claim">{row.claimName}</span>
                        </span>
                    {/if}
                    <span
                        class="railroads"
                        role="img"
                        aria-label={railroadNames(row.railroadIds) || 'No railroad'}
                    >
                        {#each row.railroadIds as railroadId (railroadId)}
                            <span class="cube" style:--fill={RAILROAD_STYLE[railroadId].fill}
                            ></span>
                        {/each}
                    </span>
                    {#if row.value !== undefined}<ValueBadge value={row.value} small />{/if}
                    {#if row.scoredThisRound !== undefined}
                        <span class="now got">{scoreText(row.scoredThisRound)}</span>
                    {:else}
                        <span class="now">{scoreText(row.scoresNow)}</span>
                    {/if}
                {:else}
                    <span class="placeholder">
                        {#if filling && gameSession.actingPlayerId}
                            {gameSession.getPlayerName(gameSession.actingPlayerId)} places here
                        {:else}
                            empty
                        {/if}
                    </span>
                {/if}
            </li>
        {/each}
    </ol>
    {#if gameSession.closedThisRound.length > 0}
        <div class="closed" aria-label="Closed this round">
            <div class="label">Closed this round</div>
            <ol class="rows">
                {#each gameSession.closedThisRound as mine (mine.position)}
                    <li class="row">
                        <span class="position">{mine.position + 1}</span>
                        <SeatChip playerId={mine.playerId} small />
                        <span class="names struck">
                            <span class="district">{districtName(mine.districtId)}</span>
                            <span class="claim">{mine.claimName}</span>
                        </span>
                        <span class="now">{scoreText(mine.scored)}</span>
                    </li>
                {/each}
            </ol>
        </div>
    {/if}
</section>

<style>
    .mine-track {
        display: flex;
        flex-direction: column;
        gap: 4px;
        min-height: 0;
        padding: 8px 9px;
        overflow-y: auto;
        border: 1px solid var(--cm-line);
        border-radius: 10px;
        background: var(--cm-panel);
        color: var(--cm-ink);
    }

    .title,
    .label {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        color: var(--cm-muted);
        font-size: 12px;
        font-weight: 800;
        letter-spacing: 0.09em;
        text-transform: uppercase;
    }

    .label {
        letter-spacing: 0.04em;
        text-transform: none;
    }

    .now-label {
        font-weight: 600;
        letter-spacing: 0;
        text-transform: none;
    }

    .boxes {
        display: flex;
        gap: 5px;
        margin: 2px 0 6px;
    }

    .box {
        display: flex;
        flex: 1;
        flex-direction: column;
        gap: 1px;
        align-items: center;
        padding: 3px 0;
        border: 1px solid var(--cm-line);
        border-radius: 6px;
        color: var(--cm-muted);
        font-size: 10px;
        font-weight: 700;
    }

    .box.done {
        background: var(--cm-panel-quiet);
    }

    .box.current {
        border: 2px solid var(--cm-ink);
        color: var(--cm-ink);
    }

    .rows {
        margin: 0;
        padding: 0;
        list-style: none;
    }

    .row {
        display: grid;
        grid-template-columns: 18px 18px minmax(0, 1fr) auto 18px 28px;
        gap: 5px;
        align-items: center;
        min-height: 34px;
        border-bottom: 1px solid var(--cm-line-soft);
        font-size: 13px;
    }

    .row.filling {
        border-radius: 6px;
        background: var(--cm-panel-quiet);
        outline: 2px solid var(--cm-ink);
        outline-offset: -2px;
    }

    .position {
        color: var(--cm-muted);
        font-size: 12px;
        font-weight: 700;
        text-align: right;
    }

    .names {
        display: flex;
        flex-direction: column;
        min-width: 0;
        line-height: 1.15;
        text-align: left;
    }

    /* A pressable name is a full row tall on a phone too. */
    .names.pick {
        justify-content: center;
        min-height: 34px;
        padding: 1px 4px;
        border: 2px solid var(--cm-gold);
        border-radius: 6px;
        background: var(--cm-gold-fill);
        cursor: pointer;
    }

    .names.pick:disabled {
        cursor: default;
    }

    .district,
    .claim {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .district {
        font-weight: 600;
    }

    .claim {
        color: var(--cm-muted);
        font-size: 11px;
    }

    .struck .district,
    .struck .claim {
        text-decoration: line-through;
    }

    .railroads {
        display: flex;
        gap: 2px;
    }

    .cube {
        width: 10px;
        height: 10px;
        border: 1px solid var(--cm-ink);
        border-radius: 2px;
        background: var(--fill);
    }

    .now {
        color: var(--cm-muted);
        font-weight: 600;
        text-align: right;
    }

    .now.got {
        color: var(--cm-scored);
        font-weight: 800;
    }

    .placeholder {
        grid-column: 2 / -1;
        color: var(--cm-muted);
        font-style: italic;
    }

    .closed {
        margin-top: 6px;
    }

    .closed .row {
        min-height: 28px;
        color: var(--cm-muted);
    }

    /* On a phone the track's rows run in two columns, down the first and then the second; the
       closed mines keep one column so their names fit. */
    @media (width < 40rem) {
        .rows.track {
            display: grid;
            grid-template-rows: repeat(var(--rows), auto);
            grid-template-columns: repeat(2, minmax(0, 1fr));
            grid-auto-flow: column;
            column-gap: 10px;
        }

        .row {
            grid-template-columns: 16px 18px minmax(0, 1fr) auto 16px 24px;
            gap: 4px;
            font-size: 12.5px;
        }

        .cube {
            width: 8px;
            height: 8px;
        }
    }
</style>
