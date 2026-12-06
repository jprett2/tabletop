<script lang="ts">
    let { prompt, figures }: { prompt: string; figures?: string } = $props()
</script>

<div class="band">
    <span class="prompt">{prompt}</span>
    {#if figures}
        <span class="figures">{figures}</span>
    {/if}
</div>

<style>
    .band {
        display: flex;
        align-items: baseline;
        gap: 12px;
        min-height: 36px;
        padding: 7px 12px;
        background: var(--br-band);
        color: var(--br-on-band);
        font-size: 16px;
        font-weight: 700;
    }

    /* The aside: the turn's figures, or a short state, in italics at the band's right. */
    .figures {
        margin-left: auto;
        font-size: 13px;
        font-style: italic;
        font-weight: 500;
        white-space: nowrap;
    }

    @media (width < 40rem) {
        .band {
            flex-wrap: wrap;
            row-gap: 2px;
            padding: 6px 10px;
            font-size: 15px;
        }

        .figures {
            width: 100%;
            margin-left: 0;
            white-space: normal;
        }
    }
</style>
