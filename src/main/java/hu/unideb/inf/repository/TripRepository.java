package hu.unideb.inf.repository;

import hu.unideb.inf.model.entity.Trip;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface TripRepository extends JpaRepository<Trip, Integer> {
    @Query("select membership.trip from UserTrip membership where membership.id.userId = :userId")
    List<Trip> findAllByUserId(@Param("userId") Integer userId);

    @Query("select membership.trip from UserTrip membership where membership.id.tripId = :id and membership.id.userId = :userId")
    Optional<Trip> findByIdAndUserId(@Param("id") Integer id, @Param("userId") Integer userId);

}