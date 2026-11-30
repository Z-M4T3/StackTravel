package hu.unideb.inf.config;

import io.swagger.v3.oas.models.OpenAPI;
import org.junit.jupiter.api.Test;
import org.springframework.context.MessageSource;
import org.springframework.context.i18n.LocaleContextHolder;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.web.client.RestClient;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;

import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;
import java.time.Instant;
import java.util.Base64;
import java.util.List;
import java.util.Locale;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class ApplicationConfigTest {

    @Test
    void aiClientUsesConfiguredBaseUrl() {
        AIClientConfig config = new AIClientConfig();
        RestClient.Builder builder = mock(RestClient.Builder.class);
        RestClient restClient = mock(RestClient.class);
        when(builder.baseUrl("http://ai.example")).thenReturn(builder);
        when(builder.build()).thenReturn(restClient);

        assertSame(restClient, config.restClient(builder, "http://ai.example"));

        verify(builder).baseUrl("http://ai.example");
        verify(builder).build();
    }

    @Test
    void jwtSigningKeyDecodesConfiguredBase64Secret() {
        byte[] secretBytes = new byte[32];
        for (int i = 0; i < secretBytes.length; i++) {
            secretBytes[i] = (byte) i;
        }

        SecretKey key = new JwtConfig().jwtSigningKey(Base64.getEncoder().encodeToString(secretBytes));

        assertArrayEquals(secretBytes, key.getEncoded());
        assertEquals("HmacSHA256", key.getAlgorithm());
    }

    @Test
    void jwtSigningKeyRejectsSecretShorterThan32Bytes() {
        String shortSecret = Base64.getEncoder().encodeToString(new byte[31]);

        assertThrows(IllegalArgumentException.class,
                () -> new JwtConfig().jwtSigningKey(shortSecret));
    }

    @Test
    void jwtSigningKeyGeneratesKeyWhenNoSecretIsConfigured() {
        SecretKey key = new JwtConfig().jwtSigningKey("");

        assertEquals(32, key.getEncoded().length);
        assertEquals("HmacSHA256", key.getAlgorithm());
    }

    @Test
    void jwtEncoderAndDecoderRoundTripSignedToken() {
        JwtConfig config = new JwtConfig();
        SecretKey key = new SecretKeySpec(new byte[32], "HmacSHA256");
        JwtEncoder encoder = config.jwtEncoder(key);
        JwtDecoder decoder = config.jwtDecoder(key);
        Instant issuedAt = Instant.now();
        String token = encoder.encode(JwtEncoderParameters.from(
                org.springframework.security.oauth2.jwt.JwsHeader.with(MacAlgorithm.HS256).build(),
                JwtClaimsSet.builder()
                        .subject("21")
                        .issuedAt(issuedAt)
                        .expiresAt(issuedAt.plusSeconds(60))
                        .build()))
                .getTokenValue();

        assertEquals("21", decoder.decode(token).getSubject());
    }

    @Test
    void i18nConfigUsesConfiguredDefaultLocaleAndMessages() {
        Locale previousDefault = LocaleContextHolder.getLocale();
        try {
            MessageSource source = new I18nConfig().messageSource("hu-HU");

            assertEquals("Felhasználó nem található (ID: 8).",
                    source.getMessage("user.not-found", new Object[]{8}, Locale.forLanguageTag("hu-HU")));
            assertEquals(Locale.forLanguageTag("hu-HU"), LocaleContextHolder.getLocale());
        } finally {
            LocaleContextHolder.setDefaultLocale(previousDefault);
        }
    }

    @Test
    void i18nConfigFallsBackToEnglishForInvalidLocaleTag() {
        Locale previousDefault = LocaleContextHolder.getLocale();
        try {
            MessageSource source = new I18nConfig().messageSource("%%%");

            assertEquals("User not found (ID: 8).",
                    source.getMessage("user.not-found", new Object[]{8}, Locale.ENGLISH));
            assertEquals(Locale.ENGLISH, LocaleContextHolder.getLocale());
        } finally {
            LocaleContextHolder.setDefaultLocale(previousDefault);
        }
    }

    @Test
    void webConfigRegistersPermissiveCorsRulesForAllPaths() {
        CorsConfigurationSource source = new WebConfig().corsConfigurationSource();
        CorsConfiguration configuration = source.getCorsConfiguration(new MockHttpServletRequest());

        assertNotNull(configuration);
        assertEquals(List.of("*"), configuration.getAllowedOriginPatterns());
        assertEquals(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"),
                configuration.getAllowedMethods());
        assertEquals(List.of("*"), configuration.getAllowedHeaders());
        assertEquals(Boolean.TRUE, configuration.getAllowCredentials());
    }

    @Test
    void swaggerConfigPublishesBearerJwtSchemeAndApiInfo() {
        OpenAPI openAPI = new SwaggerConfig().libraryApi();

        assertEquals("StackTravel API", openAPI.getInfo().getTitle());
        assertEquals("1.0.0", openAPI.getInfo().getVersion());
        assertEquals("bearer", openAPI.getComponents().getSecuritySchemes()
                .get("bearerAuth").getScheme());
        assertEquals("JWT", openAPI.getComponents().getSecuritySchemes()
                .get("bearerAuth").getBearerFormat());
    }

    @Test
    void securityConfigCreatesStrongPasswordEncoder() {
        PasswordEncoder encoder = new SecurityConfig().passwordEncoder();
        String encoded = encoder.encode("a-strong-password");

        assertNotEquals("a-strong-password", encoded);
        assertTrue(encoder.matches("a-strong-password", encoded));
        assertFalse(encoder.matches("wrong-password", encoded));
    }
}
