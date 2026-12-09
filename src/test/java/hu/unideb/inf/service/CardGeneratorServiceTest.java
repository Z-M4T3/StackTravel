package hu.unideb.inf.service;

import hu.unideb.inf.model.dto.AICardResponseDto;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentMatchers;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.web.client.RestClient;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertSame;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CardGeneratorServiceTest {
    @Mock
    private RestClient restClient;

    @Test
    void generateCardsRequestsDestinationCategoryAndCount() {
        RestClient.RequestHeadersUriSpec<?> uriSpec =
                mock(RestClient.RequestHeadersUriSpec.class);
        RestClient.ResponseSpec responseSpec =
                mock(RestClient.ResponseSpec.class);
        List<AICardResponseDto> cards = List.of(new AICardResponseDto());
        doReturn(uriSpec).when(restClient).get();
        doReturn(uriSpec).when(uriSpec).uri(
                eq("/generate/?destination={d}&category={c}&count={n}"),
                eq("Paris"), eq("CITY"), eq(3));
        when(uriSpec.retrieve()).thenReturn(responseSpec);
        when(responseSpec.body(ArgumentMatchers
                .<ParameterizedTypeReference<List<AICardResponseDto>>>any()))
                .thenReturn(cards);
        CardGeneratorService service = new CardGeneratorService(restClient);

        assertSame(cards, service.generateCards("Paris", "CITY", 3));
    }
}
