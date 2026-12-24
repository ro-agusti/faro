<script lang="ts">
	import { page } from '$app/state';
	import PasswordSheet from '$lib/components/instructor/PasswordSheet.svelte';
	import Alert from '$lib/components/ui/Alert.svelte';
	import Badge from '$lib/components/ui/Badge.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import SelectField from '$lib/components/ui/SelectField.svelte';
	import TextAreaField from '$lib/components/ui/TextAreaField.svelte';
	import TextField from '$lib/components/ui/TextField.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const ROLE_LABEL = { student: 'Alumno', instructor: 'Instructor', admin: 'Admin' } as const;
	const roleOptions = $derived(
		(data.isAdmin ? (['student', 'instructor', 'admin'] as const) : (['student'] as const)).map((r) => ({ value: r, label: ROLE_LABEL[r] }))
	);
	const groupName = $derived(Object.fromEntries(data.groups.map((g) => [g.value, g.label])));
	const filterOptions = $derived([{ value: 'none', label: 'Sin grupo' }, ...data.groups]);
	const dateFmt = new Intl.DateTimeFormat('es-AR', { dateStyle: 'short' });
	const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

	const allowedMessage = $derived.by(() => {
		if (!form || !('allowed' in form) || !form.allowed) return null;
		const a = form.allowed;
		const parts = [
			a.added.length && `${plural(a.added.length, 'email habilitado', 'emails habilitados')}`,
			a.updated.length && `${plural(a.updated.length, 'actualizado', 'actualizados')}`,
			a.existing.length && `ya tienen cuenta: ${a.existing.join(', ')} (cambiales el grupo en la lista)`,
			a.invalid.length && `no son emails válidos: ${a.invalid.join(', ')}`
		].filter(Boolean);
		return `Listo: ${parts.join(' · ')}.`;
	});

	const failed = $derived(form && 'failed' in form ? (form.failed ?? []) : []);
	const invalid = $derived(form && 'invalid' in form ? (form.invalid ?? []) : []);

	/** Auto-saves a select by submitting its form. */
	const submitOnChange = (e: Event) => (e.currentTarget as HTMLSelectElement).form?.requestSubmit();
</script>

<main class="stack">
	<h1>Alumnos</h1>

	<Alert message={form && 'error' in form ? form.error : null} />
	<Alert tone="info" message={allowedMessage} />
	{#if form && 'passwords' in form && form.passwords && form.passwords.accounts.length}
		<PasswordSheet accounts={form.passwords.accounts} reset={form.passwords.reset} loginUrl="{page.url.origin}/login" />
	{/if}
	{#if failed.length}
		<div class="alert-list" role="alert">
			<p>No se pudieron crear:</p>
			<ul>{#each failed as f (f.email)}<li>{f.email}: {f.error}</li>{/each}</ul>
		</div>
	{/if}
	{#if invalid.length}
		<p class="hint">Líneas sin un email válido (se saltearon): {invalid.join(' · ')}</p>
	{/if}

	<div class="columns">
		<section class="stack card">
			<h2>Crear cuentas</h2>
			<form method="POST" action="?/create" class="stack">
				<TextAreaField
					label="Alumnos"
					name="accounts"
					rows={6}
					required
					placeholder={'juan@gmail.com, Juan Pérez\nana@hotmail.com, Ana Gómez'}
					hint="Uno por línea: el email y, si querés, el nombre. Podés pegar dos columnas de una planilla. Hasta {data.maxBatch} por vez."
				/>
				<div class="row">
					<SelectField label="Grupo" name="groupId" options={data.groups} empty="Sin grupo" value={data.group !== 'none' ? data.group : ''} />
					{#if data.isAdmin}<SelectField label="Rol" name="role" options={roleOptions} value="student" />{/if}
				</div>
				<Button inline>Crear y ver contraseñas</Button>
			</form>
		</section>

		{#if data.google}
			<section class="stack card">
				<h2>Habilitar emails (entran con Google)</h2>
				<form method="POST" action="?/allow" class="stack">
					<TextAreaField label="Emails" name="emails" rows={4} required hint="Uno por línea, o separados por coma." />
					<div class="row">
						<SelectField label="Grupo" name="groupId" options={data.groups} empty="Sin grupo" value={data.group !== 'none' ? data.group : ''} />
						{#if data.isAdmin}<SelectField label="Rol" name="role" options={roleOptions} value="student" />{/if}
					</div>
					<Button inline>Habilitar</Button>
				</form>
			</section>
		{/if}
	</div>

	<section class="stack">
		<div class="row between">
			<h2>Lista ({data.students.length})</h2>
			<form method="GET" class="row">
				<SelectField label="Filtrar por grupo" name="group" options={filterOptions} empty="Todos" value={data.group ?? ''} onchange={submitOnChange} />
				<noscript><Button inline variant="secondary">Filtrar</Button></noscript>
			</form>
		</div>
		{#if data.students.length}
			<div class="table-wrap">
				<table class="table">
						<thead>
							<tr>
								<th>Alumno</th><th>Grupo</th><th class="num">Respuestas (30 d)</th><th class="num">% bien</th><th>Última actividad</th><th>Último simulacro</th><th></th>
							</tr>
						</thead>
						<tbody>
							{#each data.students as s (s.id)}
								<tr>
									<td>
										<div>{s.fullName ?? '—'}</div>
										<div class="hint">{s.email}</div>
										{#if s.mustChangePassword}<Badge tone="info">Contraseña temporal</Badge>{/if}
									</td>
									<td>
										<form method="POST" action="?/group">
											<input type="hidden" name="profileId" value={s.id} />
											<select name="groupId" aria-label="Grupo de {s.email}" onchange={submitOnChange}>
												<option value="" selected={!s.groupId}>Sin grupo</option>
												{#each data.groups as g (g.value)}<option value={g.value} selected={g.value === s.groupId}>{g.label}</option>{/each}
											</select>
											<noscript><button>Guardar</button></noscript>
										</form>
									</td>
									<td class="num">{s.answered}</td>
									<td class="num">{s.accuracy ?? '—'}{s.accuracy !== null ? ' %' : ''}</td>
									<td>{s.lastActivity ? dateFmt.format(new Date(s.lastActivity)) : 'Nunca'}</td>
									<td>
										{#if s.lastExamScore !== null}
											<Badge tone={s.lastExamPassed ? 'success' : 'error'}>{s.lastExamScore} %</Badge>
											<span class="hint">({s.exams})</span>
										{:else}—{/if}
									</td>
									<td>
										<form
											method="POST"
											action="?/reset"
											onsubmit={(e) => {
												if (!confirm(`¿Generar una contraseña temporal nueva para ${s.email}? La anterior deja de funcionar.`)) e.preventDefault();
											}}
										>
											<input type="hidden" name="profileId" value={s.id} />
											<input type="hidden" name="email" value={s.email} />
											<input type="hidden" name="fullName" value={s.fullName ?? ''} />
											<Button variant="secondary" inline>Nueva contraseña</Button>
										</form>
									</td>
								</tr>
							{/each}
						</tbody>
				</table>
			</div>
		{:else}
			<p class="hint">No hay alumnos{data.group ? ' en este grupo' : ''} todavía.</p>
		{/if}
	</section>

	{#if data.google}
	<section class="stack" id="pendientes">
		<h2>Emails habilitados que todavía no entraron ({data.pending.length})</h2>
		{#if data.pending.length}
			<div class="table-wrap">
				<table class="table">
					<thead><tr><th>Email</th><th>Rol</th><th>Grupo</th><th></th></tr></thead>
					<tbody>
						{#each data.pending as p (p.email)}
							<tr>
								<td>{p.email}</td>
								<td>{ROLE_LABEL[p.role]}</td>
								<td>{p.groupId ? (groupName[p.groupId] ?? '—') : '—'}</td>
								<td>
									<form method="POST" action="?/unallow">
										<input type="hidden" name="email" value={p.email} />
										<Button variant="danger" inline>Quitar</Button>
									</form>
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{:else}
			<p class="hint">No hay emails pendientes.</p>
		{/if}
	</section>
	{/if}

	{#if data.isAdmin}
		<section class="stack">
			<h2>Equipo</h2>
			<div class="table-wrap">
				<table class="table">
					<thead><tr><th>Persona</th><th>Rol</th></tr></thead>
					<tbody>
						{#each data.staff as p (p.id)}
							<tr>
								<td>{p.fullName ?? p.email}<div class="hint">{p.email}</div></td>
								<td>
									<form method="POST" action="?/role">
										<input type="hidden" name="profileId" value={p.id} />
										<select name="role" aria-label="Rol de {p.email}" onchange={submitOnChange} disabled={p.id === data.me}>
											{#each roleOptions as r (r.value)}<option value={r.value} selected={r.value === p.role}>{r.label}</option>{/each}
										</select>
									</form>
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
			<p class="hint">Para sumar a alguien al equipo, creale una cuenta con rol Instructor o Admin{data.google ? ' (o habilitá su email)' : ''}.</p>
		</section>
	{/if}
</main>

<style>
	h2 {
		margin: 0;
		font-size: 1.1rem;
	}
	.columns {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(20rem, 1fr));
		gap: 1rem;
	}
	.between {
		justify-content: space-between;
		align-items: end;
	}
	.alert-list {
		padding: 0.65rem 0.75rem;
		border-radius: var(--radius);
		background: #fdecea;
		color: #8a1c13;
	}
	.alert-list p,
	.alert-list ul {
		margin: 0;
	}
	td select {
		padding: 0.3rem;
		font: inherit;
	}
</style>
