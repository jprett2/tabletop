<script lang="ts">
    import type { Snippet } from 'svelte'

    // The action box's band: the prompt, slate, or in a railroad's colour while that railroad is in
    // play; an aside at its right (a figure, never how it was reached).
    let {
        fill,
        text,
        aside,
        children
    }: {
        fill?: string
        text?: string
        aside?: string
        children: Snippet
    } = $props()
</script>

<div class="band" style:--band={fill} style:--on-band={text}>
    <span class="prompt">{@render children()}</span>
    {#if aside}<span class="aside">{aside}</span>{/if}
</div>

<style>
    .band {
        display: flex;
        flex-wrap: wrap;
        gap: 4px 12px;
        align-items: center;
        min-height: 36px;
        padding: 6px 12px;
        background: var(--band, var(--gmo-band));
        color: var(--on-band, var(--gmo-on-band));
        font-size: 16px;
        font-weight: 700;
    }

    .prompt {
        display: inline-flex;
        flex-wrap: wrap;
        gap: 6px 12px;
        align-items: center;
    }

    .aside {
        margin-left: auto;
        font-size: 15px;
    }

    @media (width < 40rem) {
        .band {
            padding: 6px 10px;
            font-size: 15px;
        }
    }
</style>
