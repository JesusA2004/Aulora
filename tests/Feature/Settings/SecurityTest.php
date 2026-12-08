<?php

namespace Tests\Feature\Settings;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Inertia\Testing\AssertableInertia as Assert;
use Laravel\Fortify\Features;
use PragmaRX\Google2FA\Google2FA;
use Tests\TestCase;

class SecurityTest extends TestCase
{
    use RefreshDatabase;

    public function test_security_page_is_displayed(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)
            ->get(route('security.edit'))
            ->assertInertia(fn (Assert $page) => $page
                ->component('settings/security')
                ->where('canManageTwoFactor', true)
                ->where('twoFactorEnabled', false)
                ->where('requiresConfirmation', true)
                ->has('sesiones'),
            );
    }

    public function test_security_page_renders_without_two_factor_when_feature_is_disabled(): void
    {
        config(['fortify.features' => []]);

        $user = User::factory()->create();

        $this->actingAs($user)
            ->get(route('security.edit'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('settings/security')
                ->where('canManageTwoFactor', false)
                ->missing('twoFactorEnabled')
                ->missing('requiresConfirmation'),
            );
    }

    public function test_password_can_be_updated(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)
            ->from(route('security.edit'))
            ->put(route('user-password.update'), [
                'current_password' => 'password',
                'password' => 'new-password',
                'password_confirmation' => 'new-password',
            ])
            ->assertSessionHasNoErrors()
            ->assertRedirect(route('security.edit'));

        $this->assertTrue(Hash::check('new-password', $user->refresh()->password));
    }

    public function test_correct_password_must_be_provided_to_update_password(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)
            ->from(route('security.edit'))
            ->put(route('user-password.update'), [
                'current_password' => 'wrong-password',
                'password' => 'new-password',
                'password_confirmation' => 'new-password',
            ])
            ->assertSessionHasErrors('current_password')
            ->assertRedirect(route('security.edit'));
    }

    public function test_two_factor_can_be_enabled_confirmed_and_disabled(): void
    {
        $this->skipUnlessFortifyHas(Features::twoFactorAuthentication());

        $user = User::factory()->create();
        $this->actingAs($user)->from(route('security.edit'));

        $this->post(route('two-factor.enable'))->assertRedirect(route('security.edit'));
        $user->refresh();
        $this->assertNotNull($user->two_factor_secret);
        $this->assertNull($user->two_factor_confirmed_at);

        $this->getJson(route('two-factor.qr-code'))->assertOk()->assertJsonStructure(['svg', 'url']);
        $this->getJson(route('two-factor.secret-key'))->assertOk()->assertJsonStructure(['secretKey']);

        $this->post(route('two-factor.confirm'), ['code' => '000000'])
            ->assertSessionHasErrorsIn('confirmTwoFactorAuthentication', 'code');

        $codigo = (new Google2FA)->getCurrentOtp(decrypt($user->two_factor_secret));
        $this->post(route('two-factor.confirm'), ['code' => $codigo])->assertSessionHasNoErrors();
        $this->assertNotNull($user->refresh()->two_factor_confirmed_at);

        $codigos = $this->getJson(route('two-factor.recovery-codes'))->assertOk()->json();
        $this->assertCount(8, $codigos);

        $this->post(route('two-factor.regenerate-recovery-codes'))->assertRedirect();
        $this->assertNotSame($codigos, $this->getJson(route('two-factor.recovery-codes'))->json());

        $this->get(route('security.edit'))->assertInertia(fn (Assert $page) => $page->where('twoFactorEnabled', true));

        $this->delete(route('two-factor.disable'))->assertRedirect();
        $this->assertNull($user->refresh()->two_factor_secret);
    }

    public function test_login_with_two_factor_requires_the_code(): void
    {
        $this->skipUnlessFortifyHas(Features::twoFactorAuthentication());

        $google2fa = new Google2FA;
        $secreto = $google2fa->generateSecretKey();
        $user = User::factory()->create();
        $user->forceFill([
            'two_factor_secret' => encrypt($secreto),
            'two_factor_recovery_codes' => encrypt(json_encode(['codigo-uno'])),
            'two_factor_confirmed_at' => now(),
        ])->save();

        $this->post(route('login.store'), ['email' => $user->email, 'password' => 'password'])
            ->assertRedirect(route('two-factor.login'));
        $this->assertGuest();

        $this->get(route('two-factor.login'))->assertOk()->assertInertia(fn (Assert $page) => $page->component('auth/two-factor-challenge'));

        $this->post(route('two-factor.login.store'), ['code' => $google2fa->getCurrentOtp($secreto)])
            ->assertRedirect(route('inicio'));
        $this->assertAuthenticatedAs($user);
    }

    public function test_other_sessions_can_be_closed_with_the_password(): void
    {
        config(['session.driver' => 'database']);
        $user = User::factory()->create();

        DB::table('sessions')->insert([
            'id' => 'otra-sesion',
            'user_id' => $user->id,
            'ip_address' => '10.0.0.1',
            'user_agent' => 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) Safari/604.1',
            'payload' => base64_encode('x'),
            'last_activity' => now()->subHour()->timestamp,
        ]);

        $this->actingAs($user)->get(route('security.edit'))
            ->assertInertia(fn (Assert $page) => $page
                ->where('sesiones.0.dispositivo', 'iOS')
                ->where('sesiones.0.actual', false));

        $this->delete(route('sesiones.destroy'), ['password' => 'incorrecta'])->assertSessionHasErrors('password');
        $this->assertDatabaseHas('sessions', ['id' => 'otra-sesion']);

        $this->delete(route('sesiones.destroy'), ['password' => 'password'])->assertSessionHasNoErrors();
        $this->assertDatabaseMissing('sessions', ['id' => 'otra-sesion']);
    }
}
