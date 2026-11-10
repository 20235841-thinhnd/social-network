import { UsersRound } from "lucide-react";
import { Link, useParams } from "react-router";
import { Avatar, Button, Card, EmptyState, LoadingState, PageHeader } from "../components/ui";
import { useConnections, useFollow, useUser } from "../hooks/useSocialQueries";

export function ConnectionsPage({ type }: { type: "followers" | "following" }) {
  const id = useParams().id ?? "";
  const profile = useUser(id);
  const connections = useConnections(id, type);
  const follow = useFollow();
  if (profile.isLoading || connections.isLoading)
    return <LoadingState label={`Loading ${type}…`} />;
  const people = connections.data ?? [];
  return (
    <div className="mx-auto max-w-2xl pb-20 lg:pb-0">
      <PageHeader
        title={`${profile.data?.name ?? "User"}’s ${type}`}
        description={`${people.length} ${type === "followers" ? "community members" : "accounts followed"}`}
      />
      {!people.length ? (
        <EmptyState
          icon={<UsersRound />}
          title={`No ${type} yet`}
          description={`This account does not have any ${type} to show.`}
        />
      ) : (
        <Card className="divide-y divide-slate-100">
          {people.map((person) => (
            <div key={person.id} className="flex items-center gap-3 p-4">
              <Link to={`/profile/${person.id}`}>
                <Avatar src={person.avatar} name={person.name} size="lg" />
              </Link>
              <Link to={`/profile/${person.id}`} className="min-w-0 flex-1">
                <strong className="block truncate text-sm text-slate-900">{person.name}</strong>
                <span className="block truncate text-xs text-slate-500">@{person.username}</span>
              </Link>
              <Button
                variant={person.isFollowing ? "secondary" : "primary"}
                onClick={() => follow.mutate(person.id)}
              >
                {person.isFollowing ? "Following" : "Follow"}
              </Button>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
