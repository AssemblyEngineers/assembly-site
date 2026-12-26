package paths;

import java.util.List;
import java.util.Map;
import org.assemblyengine.extension.api.*;
import org.assemblyengine.extension.api.lowering.Part;
import org.assemblyengine.extension.api.space.BlockState;

public final class Entry implements Component {
  @Override
  public void register(Registry registry) {
    Role body = registry.role(
        new RoleDeclaration(new Name("body"), SpatialClass.BODY, Scope.UNSCOPED));
    Part paving = Part.of(body, "path", new BlockState("minecraft:stone_bricks", Map.of()));

    registry.elementKind(
        new ElementKind(
            new Name("path"),
            List.of(new Member(Path.AT, Member.Type.BOX), Member.solvedDataFile(Path.SOLVED)),
            List.of(),
            List.of(),
            new Path(paving)));
  }
}
