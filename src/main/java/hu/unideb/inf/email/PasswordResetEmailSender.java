package hu.unideb.inf.email;

import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.MessageSource;
import org.springframework.context.i18n.LocaleContextHolder;
import org.springframework.mail.MailPreparationException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;
import org.springframework.web.util.HtmlUtils;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.Locale;

@Service
public class PasswordResetEmailSender {

    private final JavaMailSender mailSender;
    private final MessageSource messageSource;
    private final String from;
    private final String resetPageUrl;

    public PasswordResetEmailSender(
            JavaMailSender mailSender,
            MessageSource messageSource,
            @Value("${app.mail.from}") String from,
            @Value("${app.password-reset.url}") String resetPageUrl
    ) {
        this.mailSender = mailSender;
        this.messageSource = messageSource;
        this.from = from;
        this.resetPageUrl = resetPageUrl;
    }

    public void sendResetLink(String recipient, String rawToken) {
        Locale locale = LocaleContextHolder.getLocale();
        String token = URLEncoder.encode(rawToken, StandardCharsets.UTF_8);
        String resetLink = resetPageUrl + "?token=" + token;

        String subject = resolveMessage("password.reset.subject", null, "StackTravel jelszó visszaállítása", locale);
        String plainText = resolveMessage(
                "password.reset.body",
                new Object[]{resetLink},
                "Jelszó-visszaállítási kérelmet kaptunk. Az új jelszó megadásához nyisd meg ezt a hivatkozást:\n" + resetLink,
                locale
        );
        String htmlContent = buildHtmlBody(resetLink, locale);

        MimeMessage mimeMessage = mailSender.createMimeMessage();
        try {
            MimeMessageHelper helper = new MimeMessageHelper(mimeMessage, true, StandardCharsets.UTF_8.name());
            helper.setFrom(from);
            helper.setTo(recipient);
            helper.setSubject(subject);
            helper.setText(plainText, htmlContent);
        } catch (MessagingException exception) {
            throw new MailPreparationException("Failed to prepare password reset email", exception);
        }

        mailSender.send(mimeMessage);
    }

    private String buildHtmlBody(String resetLink, Locale locale) {
        String safeLink = HtmlUtils.htmlEscape(resetLink);
        String heading = HtmlUtils.htmlEscape(resolveMessage(
                "password.reset.html.title",
                null,
                "Jelszó visszaállítása",
                locale
        ));
        String intro = HtmlUtils.htmlEscape(resolveMessage(
                "password.reset.html.intro",
                null,
                "Jelszó-visszaállítási kérelmet kaptunk a StackTravel fiókodhoz. Az alábbi gombra kattintva megadhatsz egy új jelszót:",
                locale
        ));
        String buttonLabel = HtmlUtils.htmlEscape(resolveMessage(
                "password.reset.html.button",
                null,
                "Új jelszó megadása",
                locale
        ));
        String expiry = HtmlUtils.htmlEscape(resolveMessage(
                "password.reset.html.expiry",
                null,
                "A visszaállító hivatkozás 30 percig érvényes.",
                locale
        ));
        String fallback = HtmlUtils.htmlEscape(resolveMessage(
                "password.reset.html.fallback",
                null,
                "Ha a gomb nem működik, másold be ezt a hivatkozást a böngésződbe:",
                locale
        ));
        String ignore = HtmlUtils.htmlEscape(resolveMessage(
                "password.reset.html.ignore",
                null,
                "Ha nem te kérted a jelszó visszaállítását, nyugodtan figyelmen kívül hagyhatod ezt az üzenetet.",
                locale
        ));
        String footer = HtmlUtils.htmlEscape(resolveMessage(
                "password.reset.html.footer",
                null,
                "StackTravel - Utazástervező alkalmazás",
                locale
        ));

        return "<!DOCTYPE html>"
                + "<html lang=\"hu\">"
                + "<head><meta charset=\"UTF-8\"><meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\"></head>"
                + "<body style=\"margin:0;padding:0;background-color:#F5F6FA;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#1A1C23;\">"
                + "<table role=\"presentation\" width=\"100%\" cellspacing=\"0\" cellpadding=\"0\" style=\"background-color:#F5F6FA;padding:32px 16px;\">"
                + "<tr><td align=\"center\">"
                + "<table role=\"presentation\" width=\"100%\" cellspacing=\"0\" cellpadding=\"0\" style=\"max-width:560px;background-color:#FFFFFF;border-radius:14px;overflow:hidden;border:1px solid #E5E7EB;box-shadow:0 6px 18px rgba(29,29,88,0.08);\">"
                + "<tr><td style=\"background-color:#1D1D58;padding:28px 32px;text-align:left;\">"
                + "<div style=\"font-size:22px;font-weight:800;letter-spacing:0.4px;color:#FFFFFF;\">Stack<span style=\"color:#F79900;\">Travel</span></div>"
                + "</td></tr>"
                + "<tr><td style=\"padding:32px;\">"
                + "<h1 style=\"margin:0 0 14px 0;font-size:22px;line-height:1.3;color:#1D1D58;\">" + heading + "</h1>"
                + "<p style=\"margin:0 0 24px 0;font-size:15px;line-height:1.6;color:#374151;\">" + intro + "</p>"
                + "<table role=\"presentation\" cellspacing=\"0\" cellpadding=\"0\" style=\"margin:0 0 24px 0;\">"
                + "<tr><td style=\"border-radius:8px;background-color:#F79900;\">"
                + "<a href=\"" + safeLink + "\" style=\"display:inline-block;padding:13px 26px;font-size:15px;font-weight:700;color:#FFFFFF;text-decoration:none;border-radius:8px;\">" + buttonLabel + "</a>"
                + "</td></tr></table>"
                + "<p style=\"margin:0 0 16px 0;font-size:13px;font-weight:600;color:#1D1D58;background-color:#ECECF7;padding:10px 14px;border-radius:8px;\">" + expiry + "</p>"
                + "<p style=\"margin:0 0 8px 0;font-size:13px;line-height:1.5;color:#6B7280;\">" + fallback + "</p>"
                + "<p style=\"margin:0 0 22px 0;font-size:12px;line-height:1.5;word-break:break-all;color:#1D1D58;\"><a href=\"" + safeLink + "\" style=\"color:#1D1D58;text-decoration:underline;\">" + safeLink + "</a></p>"
                + "<p style=\"margin:0;font-size:13px;line-height:1.5;color:#6B7280;border-top:1px solid #E5E7EB;padding-top:18px;\">" + ignore + "</p>"
                + "</td></tr>"
                + "<tr><td style=\"background-color:#F9FAFB;padding:16px 32px;border-top:1px solid #E5E7EB;text-align:center;\">"
                + "<p style=\"margin:0;font-size:12px;color:#9CA3AF;\">" + footer + "</p>"
                + "</td></tr>"
                + "</table>"
                + "</td></tr>"
                + "</table>"
                + "</body></html>";
    }

    private String resolveMessage(String code, Object[] args, String defaultMessage, Locale locale) {
        String resolved = messageSource.getMessage(code, args, defaultMessage, locale);
        return (resolved == null || resolved.isBlank()) ? defaultMessage : resolved;
    }
}
