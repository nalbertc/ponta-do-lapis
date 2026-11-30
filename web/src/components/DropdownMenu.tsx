import * as Dropdown from "@radix-ui/react-dropdown-menu";
import { BiLogOut } from "react-icons/bi";
import { IoChevronDown } from "react-icons/io5";
import { useAuth } from "../contexts/AuthContext";
import { Avatar } from "./Avatar";
import { Heading } from "./Heading";
import { Text } from "./Text";

export const DropdownMenu = () => {
  const { signOut, user } = useAuth();

  return (
    <Dropdown.Root>
      <Dropdown.Trigger asChild>
        <div className="flex flex-row gap-1">
          <Avatar />
          <button
            className="group focus:shadow-0 focus:outline-0 "
            aria-label="Customise options"
          >
            <IoChevronDown className="text-gray-400" />
          </button>
        </div>
      </Dropdown.Trigger>

      <Dropdown.Portal>
        <Dropdown.Content className="bg-background flex flex-col border border-primary dark:border-secondary rounded-md -right-[24px]  absolute min-w-[240px] bg-cardLigth dark:bg-cardDark">

          <Dropdown.Item
            className=" flex flex-col py-2 items-center justify-center focus:shadow-0 focus:outline-0"
          >
            <img src={"https://github.com/NalbertC.png"} alt="" className="h-16 w-16 rounded-full" />
            <Heading size="sm">{user?.name}</Heading>
            <Text >{user?.email}</Text>

          </Dropdown.Item>
          <Dropdown.Separator className="bg-slate-500 h-px mx-4" />

          <Dropdown.Item
            className="h-10 px-2 gap-3 flex flex-row items-center cursor-pointer focus:shadow-0 focus:outline-0 "
            onClick={() => signOut()}
          >

            <BiLogOut size={20} className="dark:text-white" />
            <Text>Sair
            </Text>

          </Dropdown.Item>

          <Dropdown.Arrow className="fill-primary dark:fill-secondary h-2 w-3 translate-x-[-88px]" />
        </Dropdown.Content>
      </Dropdown.Portal>
    </Dropdown.Root>
  );
};
