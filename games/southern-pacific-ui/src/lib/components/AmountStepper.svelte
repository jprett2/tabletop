<script lang="ts">
    import { stepAmount, type AmountRange } from '$lib/utils/amounts.js'

    let {
        range,
        amount = $bindable(),
        disabled,
        name,
        label = undefined,
        onenter = undefined
    }: {
        range: AmountRange
        amount: number
        disabled: boolean
        name: string
        label?: string
        onenter?: () => void
    } = $props()

    function adjust(step: number) {
        amount = stepAmount(Number.isInteger(amount) ? amount : range.lowest, step, range)
    }
</script>

<!-- One joined field: an optional label, −, the amount, +. -->
<div class="stepper">
    {#if label}
        <span class="label">{label}</span>
    {/if}
    <button
        type="button"
        class="step"
        aria-label="Lower the {name}"
        onclick={() => adjust(-1)}
        disabled={disabled || (Number.isInteger(amount) && amount <= range.lowest)}>−</button
    >
    <label class="value">
        $<input
            type="number"
            inputmode="numeric"
            aria-label={label ?? name}
            min={range.lowest}
            max={range.highest}
            step="1"
            {disabled}
            style:width="{Math.max(1, Number.isFinite(amount) ? String(amount).length : 1)}ch"
            value={amount}
            oninput={(event) => (amount = event.currentTarget.valueAsNumber)}
            onkeydown={(event) => {
                if (event.key === 'Enter') {
                    onenter?.()
                }
            }}
        />
    </label>
    <button
        type="button"
        class="step"
        aria-label="Raise the {name}"
        onclick={() => adjust(1)}
        disabled={disabled || (Number.isInteger(amount) && amount >= range.highest)}>+</button
    >
</div>

<style>
    .stepper {
        display: inline-flex;
        flex: none;
        align-items: stretch;
        height: 36px;
        overflow: hidden;
        border: 1.6px solid var(--sp-ink);
        border-radius: 7px;
        background: var(--sp-panel);
    }

    .label {
        display: inline-flex;
        align-items: center;
        padding: 0 4px 0 10px;
        color: var(--sp-muted);
        font-size: 12px;
        font-weight: 600;
    }

    .step {
        width: 34px;
        color: var(--sp-ink);
        font-size: 18px;
        font-weight: 800;
        line-height: 1;
    }

    .step:disabled {
        color: var(--sp-button-off-edge);
        cursor: default;
    }

    .value {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-width: 46px;
        padding: 0 6px;
        border-right: 1px solid var(--sp-line);
        border-left: 1px solid var(--sp-line);
        color: var(--sp-ink);
        font-size: 15px;
        font-variant-numeric: tabular-nums;
        font-weight: 800;
    }

    /* The field takes the cell's whole height, so it is as easy to reach as the buttons. */
    input {
        align-self: stretch;
        padding: 0;
        border: 0;
        background: transparent;
        font: inherit;
        text-align: left;
        appearance: textfield;
    }

    input:focus {
        outline: none;
        box-shadow: none;
    }

    /* On a phone the label is left out (the field keeps it as its name), so a long row takes
       fewer lines. */
    @media (width < 40rem) {
        .label {
            display: none;
        }

        .value {
            min-width: 42px;
        }
    }

    input::-webkit-inner-spin-button,
    input::-webkit-outer-spin-button {
        appearance: none;
        margin: 0;
    }
</style>
