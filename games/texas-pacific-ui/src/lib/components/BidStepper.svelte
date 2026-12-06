<script lang="ts">
    import { stepBid, type BidRange } from '$lib/utils/bidding.js'

    // −, the amount, + and "Bid $n": from the smallest bid to the bidder's cash. The amount starts
    // at the smallest bid and starts there again whenever the range moves.
    let {
        range,
        disabled,
        onbid
    }: { range: BidRange; disabled: boolean; onbid: (amount: number) => void } = $props()

    let amount = $derived(range.lowest)
</script>

<div class="stepper" role="group" aria-label="Bid">
    <button
        type="button"
        class="tp-btn square"
        aria-label="Lower bid"
        disabled={disabled || amount <= range.lowest}
        onclick={() => (amount = stepBid(amount, -1, range))}>−</button
    >
    <span class="amount" aria-live="polite">${amount}</span>
    <button
        type="button"
        class="tp-btn square"
        aria-label="Raise bid"
        disabled={disabled || amount >= range.highest}
        onclick={() => (amount = stepBid(amount, 1, range))}>+</button
    >
    <button type="button" class="tp-btn primary" {disabled} onclick={() => onbid(amount)}
        >Bid ${amount}</button
    >
</div>

<style>
    .stepper {
        display: inline-flex;
        gap: 7px;
        align-items: center;
    }

    .amount {
        display: inline-grid;
        min-width: 58px;
        height: 36px;
        place-items: center;
        border: 1.6px solid var(--tp-ink);
        border-radius: 7px;
        background: var(--tp-panel);
        font-size: 15px;
        font-weight: 700;
    }
</style>
