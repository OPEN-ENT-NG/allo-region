import type { UserRequestDto } from "@edifice.io/alloregion-client-rest";
import { Flex } from "@edifice.io/react";
import { RequestRow } from "./RequestRow";

type RequestListProps = {
  requests: UserRequestDto[];
};

export const RequestList = ({ requests }: RequestListProps) => (
  <Flex as="ul" direction="column" gap="16" className="list-unstyled m-0">
    {requests.map((request) => (
      <li key={request.id}>
        <RequestRow request={request} />
      </li>
    ))}
  </Flex>
);
