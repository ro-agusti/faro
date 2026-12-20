<script lang="ts">
	import SelectField from '$lib/components/ui/SelectField.svelte';
	import TextField from '$lib/components/ui/TextField.svelte';

	type Props = {
		staff: { id: string; email: string; fullName: string | null }[];
		values?: { name?: string; examDate?: string | null; instructorId?: string | null };
	};
	let { staff, values = {} }: Props = $props();
</script>

<div class="row fields">
	<TextField label="Nombre" name="name" required maxlength={80} value={values.name ?? ''} />
	<TextField label="Fecha de examen" name="examDate" type="date" value={values.examDate ?? ''} />
	<SelectField
		label="Instructor a cargo"
		name="instructorId"
		empty="—"
		value={values.instructorId ?? ''}
		options={staff.map((s) => ({ value: s.id, label: s.fullName ?? s.email }))}
	/>
</div>

<style>
	.fields {
		align-items: end;
	}
</style>
