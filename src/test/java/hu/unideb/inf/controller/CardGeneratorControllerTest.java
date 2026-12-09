package hu.unideb.inf.controller;

import hu.unideb.inf.model.dto.AICardResponseDto;
import hu.unideb.inf.service.CardGeneratorService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertSame;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CardGeneratorControllerTest {
    @Mock CardGeneratorService service;

    private CardGeneratorController controller;

    @BeforeEach
    void setUp() {
        controller = new CardGeneratorController(service);
    }

    @Test
    void generatePassesDestinationCategoryAndCountToService() {
        List<AICardResponseDto> result = List.of(new AICardResponseDto());
        when(service.generateCards("Paris", "CITY", 3)).thenReturn(result);

        assertSame(result, controller.generate("Paris", "CITY", 3));
        verify(service).generateCards("Paris", "CITY", 3);
    }
}
