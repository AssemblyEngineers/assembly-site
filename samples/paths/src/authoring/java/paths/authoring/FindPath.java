package paths.authoring;

import java.util.ArrayList;
import java.util.List;
import org.assemblyengine.authoring.api.*;
import org.assemblyengine.extension.api.*;
import org.assemblyengine.extension.api.space.*;

/** Finds the paving in a box of the world and proposes a path for it. */
final class FindPath implements Surveyor {
  static final Member NAME = Member.openName(new Name("name"), new Name("path"));
  private static final String PAVING = "minecraft:stone_bricks";

  @Override
  public SurveyOutcome survey(SurveyProblem problem, Job job) {
    Box box = problem.boxes().getFirst();
    Name name = problem.settings().name(NAME.name());
    if (problem.hasElement(name)) {
      return new Stopped(
          "The assembly already has something called " + name.text() + ".",
          List.of(new Stop("Rename it, then look for the path again.", box)));
    }

    // Look from the top down, and use the first layer that has any paving.
    for (long y = box.max().y(); y >= box.min().y(); y--) {
      if (job.cancelled()) return new Stopped("Cancelled.", List.of());
      List<Position> paved = paved(problem.world(), box, y);
      if (!paved.isEmpty()) return propose(problem.world(), name, around(paved));
    }
    return new Stopped(
        "There is no path in this box.", List.of(new Stop("Draw it around stone bricks.", box)));
  }

  private static SurveyProposal propose(SnapshotWorld world, Name name, Box path) {
    List<Stop> gaps = new ArrayList<>();
    for (long z = path.min().z(); z <= path.max().z(); z++) {
      for (long x = path.min().x(); x <= path.max().x(); x++) {
        Position at = new Position(x, path.min().y(), z);
        if (!isPaved(world, at)) gaps.add(new Stop("This block isn't paved yet.", new Box(at, at)));
      }
    }
    String at = "{ min = " + text(path.min()) + " max = " + text(path.max()) + " }";
    var element = new DesignEdit.NewElement(
        "paths", new Name("path"), name, List.of(new Edit(new Name("at"), at)));
    return new SurveyProposal(List.of(), List.of(element), "Adds the path " + name.text() + ".", gaps);
  }

  private static List<Position> paved(SnapshotWorld world, Box box, long y) {
    List<Position> found = new ArrayList<>();
    for (long z = box.min().z(); z <= box.max().z(); z++) {
      for (long x = box.min().x(); x <= box.max().x(); x++) {
        Position at = new Position(x, y, z);
        if (isPaved(world, at)) found.add(at);
      }
    }
    return found;
  }

  private static boolean isPaved(SnapshotWorld world, Position at) {
    return world.block((int) at.x(), (int) at.y(), (int) at.z()).equals(PAVING);
  }

  /** The smallest box around blocks of one layer. */
  private static Box around(List<Position> blocks) {
    long y = blocks.getFirst().y();
    var x = blocks.stream().mapToLong(Position::x).summaryStatistics();
    var z = blocks.stream().mapToLong(Position::z).summaryStatistics();
    return new Box(
        new Position(x.getMin(), y, z.getMin()), new Position(x.getMax(), y, z.getMax()));
  }

  private static String text(Position at) {
    return "[" + at.x() + ", " + at.y() + ", " + at.z() + "]";
  }
}
