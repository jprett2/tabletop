<script lang="ts">
    let {
        minimum,
        maximum,
        disabled,
        onbid
    }: {
        minimum: number
        maximum: number
        // While a save is in flight: every part is disabled and no bid is sent.
        disabled: boolean
        onbid: (amount: number) => void
    } = $props()

    // The stepper starts at the least bid, and the player steps it within their cash.
    let amount = $derived(minimum)

    const valid = $derived(Number.isInteger(amount) && amount >= minimum && amount <= maximum)

    function clamp(value: number): number {
        return Math.min(maximum, Math.max(minimum, value))
    }

    function adjust(step: number) {
        amount = clamp((Number.isInteger(amount) ? amount : minimum) + step)
    }

    function bid() {
        if (valid && !disabled) {
            onbid(amount)
        }
    }
</script>

<div class="stepper">
    <div class="box" class:invalid={!valid}>
        <button
            type="button"
            class="step"
            aria-label="Lower the bid"
            onclick={() => adjust(-1)}
            disabled={disabled || !Number.isInteger(amount) || amount <= minimum}>−</button
        >
        <label class="amount">
            $<input
                type="number"
                inputmode="numeric"
                aria-label="Bid amount"
                min={minimum}
                max={maximum}
                step="1"
                value={amount}
                {disabled}
                oninput={(event) => (amount = event.currentTarget.valueAsNumber)}
                onkeydown={(event) => {
                    if (event.key === 'Enter') {
                        bid()
                    }
                }}
            />
        </label>
        <button
            type="button"
            class="step"
            aria-label="Raise the bid"
            onclick={() => adjust(1)}
            disabled={disabled || !Number.isInteger(amount) || amount >= maximum}>+</button
        >
    </div>
    <button type="button" class="gmo-btn dark" disabled={disabled || !valid} onclick={bid}
        >{valid ? `Bid $${amount}` : 'Bid'}</button
    >
</div>

<style>
    .stepper {
        display: inline-flex;
        align-items: center;
        gap: 8px;
    }

    /* The figure between its two steps, in one framed box. */
    .box {
        display: inline-flex;
        align-items: stretch;
        height: 36px;
        overflow: hidden;
        border: 1.6px solid var(--gmo-ink);
        border-radius: 7px;
        background: var(--gmo-panel);
    }

    .box.invalid {
        border-color: var(--gmo-railroad-red);
    }

    .step {
        width: 34px;
        background: var(--gmo-disabled-fill);
        color: var(--gmo-ink);
        font-size: 18px;
        font-weight: 700;
        line-height: 1;
    }

    .step:disabled {
        color: var(--gmo-disabled);
        cursor: default;
    }

    .amount {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-width: 58px;
        color: var(--gmo-ink);
        font-size: 17px;
        font-weight: 700;
    }

    input {
        width: 2.2em;
        height: 100%;
        border: none;
        padding: 0;
        background: transparent;
        color: inherit;
        font: inherit;
        text-align: center;
        appearance: textfield;
        -moz-appearance: textfield;
    }

    input:focus {
        outline: none;
        box-shadow: none;
    }

    input::-webkit-inner-spin-button,
    input::-webkit-outer-spin-button {
        margin: 0;
        -webkit-appearance: none;
    }

    input:disabled {
        color: var(--gmo-disabled);
        cursor: default;
    }

    .gmo-btn:disabled {
        border-color: var(--gmo-disabled-line);
        background: var(--gmo-disabled-fill);
        color: var(--gmo-disabled);
    }
</style>
