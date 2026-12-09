package hu.unideb.inf.service;

import hu.unideb.inf.exceptions.TripNotFoundException;
import hu.unideb.inf.exceptions.UserNotFoundException;
import hu.unideb.inf.mapper.EntityMapper;
import hu.unideb.inf.model.dto.TripDto;
import hu.unideb.inf.model.entity.Trip;
import hu.unideb.inf.model.entity.User;
import hu.unideb.inf.model.entity.UserTrip;
import hu.unideb.inf.repository.TripRepository;
import hu.unideb.inf.repository.UserRepository;
import hu.unideb.inf.repository.UserTripRepository;
import org.springframework.context.MessageSource;
import org.springframework.context.i18n.LocaleContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.util.Base64;

@Service
@Transactional
public class TripService {

    private static final SecureRandom SECURE_RANDOM = new SecureRandom();
    private static final int PUBLIC_KEY_BYTES = 18;

    private final TripRepository tripRepository;
    private final UserRepository userRepository;
    private final UserTripRepository userTripRepository;
    private final MessageSource messageSource;
    private final EntityMapper mapper;

    public TripService(
            TripRepository tripRepository,
            UserRepository userRepository,
            UserTripRepository userTripRepository,
            MessageSource messageSource,
            EntityMapper mapper
    ) {
        this.tripRepository = tripRepository;
        this.userRepository = userRepository;
        this.userTripRepository = userTripRepository;
        this.messageSource = messageSource;
        this.mapper = mapper;
    }

    public TripDto create(Integer userId, TripDto dto) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new UserNotFoundException(
                        message("user.not-found", userId)));

        Trip trip = mapper.dtoToTrip(dto);
        if (trip.getName() != null) {
            trip.setName(trip.getName().trim());
        }
        trip.setPublicKey(generateRandomPublicKey());
        Trip saved = tripRepository.save(trip);

        UserTrip membership = new UserTrip();
        membership.setId(new UserTrip.Id(saved.getId(), userId));
        membership.setTrip(saved);
        membership.setUser(user);
        membership.setPermissionLevel("OWNER");
        userTripRepository.save(membership);

        return mapper.tripToDto(saved);
    }

    @Transactional(readOnly = true)
    public TripDto getById(Integer id) {
        return mapper.tripToDto(findTripOrThrow(id));
    }

    public void delete(Integer id) {
        tripRepository.delete(findTripOrThrow(id));
    }

    public TripDto update(Integer id, TripDto dto) {
        Trip trip = findTripOrThrow(id);

        if (dto.getName() != null && !dto.getName().isBlank()) {
            trip.setName(dto.getName().trim());
        }
        if (trip.getPublicKey() == null || trip.getPublicKey().isBlank()) {
            trip.setPublicKey(generateRandomPublicKey());
        }
        trip.setStartDate(dto.getStartDate());
        trip.setEndDate(dto.getEndDate());

        Trip saved = tripRepository.save(trip);
        return mapper.tripToDto(saved);
    }

    private String generateRandomPublicKey() {
        byte[] bytes = new byte[PUBLIC_KEY_BYTES];
        SECURE_RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private Trip findTripOrThrow(Integer id) {
        return tripRepository.findById(id)
                .orElseThrow(() -> new TripNotFoundException(
                        message("trip.not-found", id)));
    }

    private String message(String code, Object... args) {
        return messageSource.getMessage(code, args, LocaleContextHolder.getLocale());
    }
}
