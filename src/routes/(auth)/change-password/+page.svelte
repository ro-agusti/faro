<script lang="ts">
	import AuthCard from '$lib/components/auth/AuthCard.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import TextField from '$lib/components/ui/TextField.svelte';

	let { form } = $props();
</script>

<AuthCard title="Elegí tu contraseña" error={form?.error}>
	<form method="POST" class="stack">
		<TextField label="Nueva contraseña" name="password" type="password" autocomplete="new-password" minlength={8} required />
		<TextField label="Repetila" name="confirm" type="password" autocomplete="new-password" minlength={8} required />
		<Button>Guardar y entrar</Button>
	</form>
</AuthCard>

