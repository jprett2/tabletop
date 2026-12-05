<script lang="ts">
    import { onMount } from 'svelte'
    import { Harness, mountDynamicComponent } from '@tabletop/frontend-components'
    import { largeFixtureBoardFor, playMapsOn } from '@tabletop/gulf-mobile-ohio/testing'
    import { UiDefinition } from '../lib/index.js'
    import '../app.css'

    // The development harness only: the real maps' hex tables are not transcribed yet, so the
    // harness plays the Southern US on the large test board. The shipped table never reads it.
    playMapsOn(largeFixtureBoardFor)

    let target: HTMLDivElement
    onMount(
        () =>
            mountDynamicComponent(target, {
                component: Harness,
                props: { definition: UiDefinition }
            }).destroy
    )
</script>

<svelte:head><title>Gulf, Mobile &amp; Ohio</title></svelte:head>
<div bind:this={target}></div>
