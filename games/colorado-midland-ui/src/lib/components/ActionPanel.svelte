<script lang="ts">
    import { claimChoiceKey } from '$lib/animators/motion.svelte.js'
    import type { DistrictId, RailroadId } from '@tabletop/colorado-midland'
    import type { ClaimChoice } from '$lib/model/session.svelte.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { RAILROAD_STYLE, districtName, railroadName } from '$lib/utils/style.js'
    import ValueBadge from './ValueBadge.svelte'

    const gameSession = getGameSession()

    const position = $derived(
        gameSession.fillingPosition === undefined ? undefined : gameSession.fillingPosition + 1
    )

    function points(count: number): string {
        return `${count} ${count === 1 ? 'point' : 'points'} left`
    }

    const bonus = $derived.by(() => {
        const bigBonus = gameSession.bigBonus
        if (!bigBonus) return undefined
        const names = bigBonus.playerIds.map((playerId) => gameSession.getPlayerName(playerId))
        return `Big Bonus, ${bigBonus.districtName}: ${names.join(', ')} +1`
    })

    const takeoverStyle = $derived(
        gameSession.takeover ? RAILROAD_STYLE[gameSession.takeover.railroadId] : undefined
    )
</script>

{#snippet claimButtons(choices: ClaimChoice[], onPick: (districtId: DistrictId) => void)}
    {#each choices as choice (choice.districtId)}
        <button
            type="button"
            class="btn pick"
            aria-label="{districtName(choice.districtId)}, {choice.claimName}, {choice.count}"
            disabled={!gameSession.canAct}
            onclick={() => onPick(choice.districtId)}
            {@attach gameSession.motion.target(claimChoiceKey(choice.districtId))}
        >
            <ValueBadge value={choice.value} small />
            <span class="names">
                <span>{districtName(choice.districtId)}</span>
                <span class="claim">{choice.claimName}</span>
            </span>
            <span class="count">{choice.count}</span>
        </button>
    {/each}
{/snippet}

{#snippet railroadButtons(
    railroadIds: readonly RailroadId[],
    onPick: (railroadId: RailroadId) => void,
    prefix: string
)}
    {#each railroadIds as railroadId (railroadId)}
        {@const style = RAILROAD_STYLE[railroadId]}
        <button
            type="button"
            class="btn fill pick"
            style:--fill={style.fill}
            style:--on-fill={style.text}
            disabled={!gameSession.canAct}
            onclick={() => onPick(railroadId)}>{prefix}{style.name}</button
        >
    {/each}
{/snippet}

<!-- One band with the prompt, then one row of choices. -->
<div class="panel">
    {#if gameSession.choosingFirstRailroad}
        <div class="band">Choose the first railroad</div>
        <div class="row">
            {@render railroadButtons(
                gameSession.firstRailroadChoices,
                (railroadId) => gameSession.chooseFirstRailroad(railroadId),
                ''
            )}
        </div>
    {:else if gameSession.placingClaim}
        <div class="band">Place a claim{position ? ` · position ${position}` : ''}</div>
        <div class="row">
            {@render claimButtons(gameSession.claimChoices, (districtId) =>
                gameSession.placeClaim(districtId)
            )}
        </div>
    {:else if gameSession.stagedAction === 'start'}
        {#if gameSession.stagedGroup}
            <div class="band">Start {railroadName(gameSession.stagedGroup)}</div>
            <div class="row"><span class="hint">Choose a ringed city</span></div>
        {:else}
            <div class="band">Start a railroad</div>
            <div class="row">
                {@render railroadButtons(
                    gameSession.startGroups,
                    (groupId) => gameSession.chooseStartGroup(groupId),
                    ''
                )}
            </div>
        {/if}
    {:else if gameSession.stagedAction === 'shutDown'}
        {#if gameSession.stagedMine}
            <div class="band">
                Shut down {districtName(gameSession.stagedMine.districtId)} at {gameSession
                    .stagedMine.position + 1}
            </div>
            <div class="row">
                {@render claimButtons(gameSession.replacementChoices, (districtId) =>
                    gameSession.chooseReplacement(districtId)
                )}
            </div>
        {:else}
            <div class="band">Shut down a mine</div>
            <div class="row">
                {#each gameSession.ownMines as mine (mine.mineId)}
                    <button
                        type="button"
                        class="btn pick"
                        disabled={!gameSession.canAct}
                        onclick={() => gameSession.chooseMineToShut(mine.mineId)}
                    >
                        <span class="position">{mine.position + 1}</span>
                        <span>{districtName(mine.districtId)}</span>
                        <span class="claim">{mine.claimName}</span>
                    </button>
                {/each}
            </div>
        {/if}
    {:else if gameSession.choosingAction && gameSession.actionChoices}
        {@const choices = gameSession.actionChoices}
        <div class="band">Choose an action</div>
        <div class="row">
            <button
                type="button"
                class="btn"
                disabled={!gameSession.canAct || !choices.build}
                onclick={() => gameSession.chooseBuild()}>Build track</button
            >
            <button
                type="button"
                class="btn"
                disabled={!gameSession.canAct || !choices.start}
                onclick={() => gameSession.chooseStart()}>Start a railroad</button
            >
            <button
                type="button"
                class="btn"
                disabled={!gameSession.canAct || !choices.shutDown}
                onclick={() => gameSession.chooseShutDown()}>Shut down a mine</button
            >
        </div>
    {:else if gameSession.building && gameSession.takeover && takeoverStyle}
        <div class="band" style:--band={takeoverStyle.fill} style:--on-band={takeoverStyle.text}>
            <span
                >{takeoverStyle.name} placed its last cube{gameSession.pointsLeft === undefined
                    ? ''
                    : ` · ${points(gameSession.pointsLeft)}`}</span
            >
        </div>
        <div class="row">
            {@render railroadButtons(
                gameSession.takeover.groupIds,
                (groupId) => gameSession.takeOver(groupId),
                'Take over '
            )}
            <button
                type="button"
                class="btn"
                disabled={!gameSession.canAct}
                onclick={() => gameSession.declineTakeover()}>No takeover</button
            >
        </div>
    {:else if gameSession.building && gameSession.nothingFits}
        <div class="band">
            <span>Nothing fits: {points(gameSession.pointsLeft ?? 0)}</span>
            {#if bonus}<span class="aside">{bonus}</span>{/if}
        </div>
        <div class="row">
            <button
                type="button"
                class="btn"
                disabled={!gameSession.canAct}
                onclick={() => gameSession.finishBuild()}>Finish build</button
            >
        </div>
    {:else if gameSession.building}
        <div class="band">
            <span>Build track: {points(gameSession.pointsLeft ?? 0)}</span>
            {#if bonus}<span class="aside">{bonus}</span>{/if}
        </div>
        <div class="row"><span class="hint">Choose a ringed hex</span></div>
    {/if}
</div>

<style>
    .panel {
        display: flex;
        flex-direction: column;
    }

    .band {
        display: flex;
        flex-wrap: wrap;
        gap: 4px 12px;
        align-items: baseline;
        min-height: 36px;
        padding: 7px 12px;
        background: var(--band, var(--cm-band));
        color: var(--on-band, var(--cm-on-band));
        font-size: 16px;
        font-weight: 700;
    }

    /* A note on the band's right: the Big Bonus the Build just paid. */
    .aside {
        margin-left: auto;
        font-size: 13px;
        font-style: italic;
        font-weight: 500;
    }

    .hint {
        color: var(--cm-muted);
        font-style: italic;
    }

    .position {
        color: var(--cm-muted);
        font-weight: 700;
    }

    .claim {
        color: var(--cm-muted);
        font-weight: 500;
    }

    /* A claim button's district, with the name of the card it places under it, as on the Mine
       Track, so the row stays as compact as a district alone. */
    .names {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        line-height: 1.1;
    }

    .names .claim {
        font-size: 11px;
    }

    .row {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        align-items: center;
        padding: 8px 12px;
    }

    .btn {
        display: inline-flex;
        gap: 6px;
        align-items: center;
        min-height: 36px;
        padding: 3px 10px;
        border: 1.6px solid var(--cm-ink);
        border-radius: 7px;
        background: var(--cm-panel);
        color: var(--cm-ink);
        font-size: 13px;
        font-weight: 600;
        white-space: nowrap;
    }

    .btn.fill {
        background: var(--fill);
        color: var(--on-fill);
    }

    /* Gold marks what the player may choose. */
    .btn.pick {
        border: 2.5px solid var(--cm-gold);
        box-shadow: 0 0 0 2px var(--cm-gold-fill) inset;
    }

    .btn.fill.pick {
        box-shadow: none;
    }

    .btn:disabled {
        cursor: default;
    }

    /* An action the turn may not take now: greyed, with no reason given. */
    .btn:disabled:not(.pick) {
        border-color: var(--cm-disabled-line);
        background: var(--cm-disabled-fill);
        color: var(--cm-disabled);
    }

    .count {
        font-weight: 800;
    }

    @media (width < 40rem) {
        .band {
            padding: 6px 10px;
            font-size: 15px;
        }

        .row {
            padding: 8px 10px;
        }

        .btn {
            padding: 3px 7px;
            font-size: 12.5px;
        }

        .aside {
            width: 100%;
            margin-left: 0;
        }
    }
</style>
